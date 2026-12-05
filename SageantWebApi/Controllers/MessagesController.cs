using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SageantWebApi.Data;
using SageantWebApi.Integrations;

namespace SageantWebApi.Controllers
{
    // Notification Agent tools + Messages page. Nothing is sent until a person approves it.
    // Uses sample data in memory (no tables yet).
    [Authorize]
    [Route("api/sageant/messages")]
    [ApiController]
    public class MessagesController : ControllerBase
    {
        private static readonly string[] Statuses = ["draft", "approved", "sent", "failed", "cancelled"];

        private readonly AppDbContext _db;
        private readonly SampleStore _store;
        private readonly IWhatsAppClient _whatsApp;

        public MessagesController(AppDbContext db, SampleStore store, IWhatsAppClient whatsApp)
        {
            _db = db;
            _store = store;
            _whatsApp = whatsApp;
        }

        private SampleOrg Org => _store.For(Access.OrgId(User));

        private ObjectResult NoPermission(string code) =>
            StatusCode(StatusCodes.Status403Forbidden, new { message = $"Your role does not include {code}." });

        // GET api/sageant/messages?status=draft  (newest first; numbers masked)
        [HttpGet]
        public async Task<IActionResult> GetAll([FromQuery] string? status)
        {
            if (!await Access.Can(User, _db, "messages.read"))
                return NoPermission("messages.read");
            if (status is not null && !Statuses.Contains(status))
                return BadRequest(new { message = "Unknown status." });

            var org = Org;
            lock (org.Gate)
                return Ok(org.Messages
                    .Where(m => status == null || m.Status == status)
                    .OrderByDescending(m => m.CreatedAt)
                    .Select(m => Row(org, m))
                    .ToList());
        }

        // POST api/sageant/messages/drafts
        // body: { "orderIds": [5, 7], "runId": 3 }  writes a delay notice for each short order
        [HttpPost("drafts")]
        public async Task<IActionResult> Draft([FromBody] DraftMessagesRequest req)
        {
            if (!await Access.Can(User, _db, "messages.create"))
                return NoPermission("messages.create");

            var orgId = Access.OrgId(User);
            // owner tokens carry the shop name; team-member tokens need one database read
            var shopName = User.FindFirstValue("kind") != "user" && !string.IsNullOrWhiteSpace(User.FindFirstValue("name"))
                ? User.FindFirstValue("name")!
                : await _db.Organisations.Where(o => o.OrgId == orgId).Select(o => o.Name).FirstOrDefaultAsync() ?? "our shop";
            var org = Org;
            var actor = Access.Actor(User);

            lock (org.Gate)
            {
                if (req.RunId is not null && org.Runs.All(r => r.RunId != req.RunId))
                    return BadRequest(new { message = "Agent run not found." });

                var drafted = new List<object>();
                var skipped = new List<object>();
                foreach (var orderId in req.OrderIds.Distinct())
                {
                    var o = org.Orders.FirstOrDefault(x => x.OrderId == orderId);
                    if (o is null)
                    {
                        skipped.Add(new { orderId, orderNumber = (string?)null, reason = "Order not found." });
                        continue;
                    }
                    var c = org.Customers.FirstOrDefault(x => x.CustomerId == o.CustomerId);

                    // plain business rules: only short orders, a WhatsApp number, consent, one message per order
                    string? reason =
                        o.Status != "short" ? "Order is not short." :
                        c is null || string.IsNullOrEmpty(c.Phone) ? "Customer has no WhatsApp number." :
                        !c.WhatsAppOptIn ? "Customer has not agreed to WhatsApp messages." :
                        org.Messages.Any(m => m.OrderId == o.OrderId && m.Status is "draft" or "approved" or "sent")
                            ? "Order already has a message." : null;
                    if (reason is not null)
                    {
                        skipped.Add(new { orderId, o.OrderNumber, reason });
                        continue;
                    }

                    var msg = new SampleMessage
                    {
                        MessageId = org.NextMessageId(),
                        CustomerId = c!.CustomerId,
                        OrderId = o.OrderId,
                        Channel = "whatsapp",
                        ToAddress = c.Phone!,
                        Body = DelayNotice(shopName, c.FullName, o),
                        Status = "draft",
                        RunId = req.RunId,
                        CreatedBy = req.RunId is null ? actor : "agent:notification"
                    };
                    org.Messages.Add(msg);
                    drafted.Add(Row(org, msg));
                }

                return Ok(new { draftedCount = drafted.Count, drafted, skipped });
            }
        }

        // POST api/sageant/messages/approve
        // body: { "messageIds": [1, 2] }  approves drafts and sends them on WhatsApp
        [HttpPost("approve")]
        public async Task<IActionResult> Approve([FromBody] MessageIdsRequest req)
        {
            if (!await Access.Can(User, _db, "messages.update"))
                return NoPermission("messages.update");

            var org = Org;
            var actor = Access.Actor(User);
            List<SampleMessage> toSend;
            lock (org.Gate)
            {
                var ids = req.MessageIds.Distinct().ToList();
                toSend = org.Messages.Where(m => ids.Contains(m.MessageId) && m.Status == "draft").ToList();
                if (toSend.Count != ids.Count)
                    return Conflict(new { message = "Only draft messages can be approved. Refresh and try again." });

                foreach (var m in toSend)
                {
                    m.Status = "approved";
                    m.ApprovedBy = actor;
                    m.ApprovedAt = DateTime.UtcNow;
                }
            }

            // send outside the lock (a real WhatsApp call takes time)
            var results = new List<(SampleMessage Message, WhatsAppResult Result)>();
            foreach (var m in toSend)
                results.Add((m, await _whatsApp.SendAsync(m.ToAddress, m.Body)));

            lock (org.Gate)
            {
                foreach (var (m, r) in results)
                {
                    m.Status = r.Ok ? "sent" : "failed";
                    m.ProviderMessageId = r.ProviderMessageId;
                    m.Error = r.Error;
                    m.SentAt = r.Ok ? DateTime.UtcNow : null;
                }
                FinishRuns(org, toSend);
                return Ok(new { mode = _whatsApp.Mode, messages = toSend.Select(m => Row(org, m)).ToList() });
            }
        }

        // POST api/sageant/messages/{id}/cancel  (drafts only)
        [HttpPost("{id:long}/cancel")]
        public async Task<IActionResult> Cancel(long id)
        {
            if (!await Access.Can(User, _db, "messages.delete"))
                return NoPermission("messages.delete");

            var org = Org;
            lock (org.Gate)
            {
                var m = org.Messages.FirstOrDefault(x => x.MessageId == id);
                if (m is null)
                    return NotFound(new { message = "Message not found." });
                if (m.Status != "draft")
                    return Conflict(new { message = "Only a draft can be cancelled." });

                m.Status = "cancelled";
                FinishRuns(org, [m]);
                return Ok(Row(org, m));
            }
        }

        // a waiting run is done once none of its messages are drafts any more (call inside lock)
        private static void FinishRuns(SampleOrg org, IEnumerable<SampleMessage> changed)
        {
            foreach (var runId in changed.Where(m => m.RunId != null).Select(m => m.RunId!.Value).Distinct())
            {
                var run = org.Runs.FirstOrDefault(r => r.RunId == runId);
                if (run is { Status: "waiting" } && !org.Messages.Any(m => m.RunId == runId && m.Status == "draft"))
                {
                    run.Status = "done";
                    run.FinishedAt = DateTime.UtcNow;
                }
            }
        }

        // the delay notice text; plain template, the same every time
        private static string DelayNotice(string shopName, string fullName, SampleOrder o)
        {
            var firstName = fullName.Split(' ', StringSplitOptions.RemoveEmptyEntries).FirstOrDefault() ?? fullName;
            var items = string.Join(", ", o.Items.Where(i => i.ShortQty > 0).Select(i => i.Name));
            return $"Assalam o Alaikum {firstName}, thank you for your order {o.OrderNumber} from {shopName}. " +
                   $"{items} {(o.Items.Count(i => i.ShortQty > 0) > 1 ? "are" : "is")} out of stock right now, so your order will take a little longer. " +
                   "We will message you as soon as it is ready. Reply here if you would like to change or cancel the order.";
        }

        // call inside lock (org.Gate)
        private static object Row(SampleOrg org, SampleMessage m) => new
        {
            m.MessageId,
            m.OrderId,
            orderNumber = org.Orders.FirstOrDefault(o => o.OrderId == m.OrderId)?.OrderNumber,
            customerName = org.Customers.FirstOrDefault(c => c.CustomerId == m.CustomerId)?.FullName,
            m.Channel,
            to = Mask.Phone(m.ToAddress),
            m.Body,
            m.Status,
            m.ProviderMessageId,
            m.Error,
            m.RunId,
            m.CreatedBy,
            m.ApprovedBy,
            m.ApprovedAt,
            m.SentAt,
            m.CreatedAt
        };
    }

    public record DraftMessagesRequest([Required] List<long> OrderIds, long? RunId);

    public record MessageIdsRequest([Required, MinLength(1)] List<long> MessageIds);
}
