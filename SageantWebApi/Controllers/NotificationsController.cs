using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SageantWebApi.Data;
using SageantWebApi.Data.Entities;

namespace SageantWebApi.Controllers
{
    // notifications of an org (the bell); any valid token for now
    [Authorize]
    [Route("api/sageant/notifications")]
    [ApiController]
    public class NotificationsController : ControllerBase
    {
        private readonly AppDbContext _db;

        public NotificationsController(AppDbContext db)
        {
            _db = db;
        }

        // org id from the token; our tokens always have it
        private long OrgId => long.Parse(User.FindFirstValue("org_id")!);

        // GET api/sageant/notifications?page=1&pageSize=20
        [HttpGet]
        public async Task<IActionResult> List([FromQuery] int page = 1, [FromQuery] int pageSize = 20)
        {
            if (page < 1 || pageSize < 1 || pageSize > 50)
                return BadRequest(new { message = "page must be 1 or more and pageSize 1 to 50." });

            var query = _db.Notifications.AsNoTracking().Where(n => n.OrgId == OrgId);

            var total = await query.CountAsync();
            var rows = await query
                .OrderByDescending(n => n.CreatedAt)
                .ThenByDescending(n => n.NotificationId)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            return Ok(new
            {
                page,
                pageSize,
                totalCount = total,
                items = rows.Select(ToResponse)
            });
        }

        // POST api/sageant/notifications
        // body: { "title": "Order #1042 has a shortage", "link": "/orders/1042" }
        [HttpPost]
        public async Task<IActionResult> Create([FromBody] CreateNotificationRequest req)
        {
            var title = req.Title.Trim();
            if (title.Length == 0)
                return BadRequest(new { message = "Title cannot be empty." });

            var notification = new Notification
            {
                OrgId = OrgId,
                Title = title,
                Link = string.IsNullOrWhiteSpace(req.Link) ? null : req.Link.Trim()
            };
            _db.Notifications.Add(notification);
            await _db.SaveChangesAsync();

            return StatusCode(StatusCodes.Status201Created, ToResponse(notification));
        }

        // used by the other controllers: adds a notification after their change is saved
        internal static async Task Add(AppDbContext db, long orgId, string title, string? link = null)
        {
            try
            {
                db.Notifications.Add(new Notification
                {
                    OrgId = orgId,
                    Title = title.Length > 200 ? title[..200] : title,
                    Link = link
                });
                await db.SaveChangesAsync();
            }
            catch
            {
                // the action already worked, so a failed notification must not fail the request
            }
        }

        // "title, status" from the fields that were sent
        internal static string Fields(params (string Name, bool Sent)[] fields) =>
            string.Join(", ", fields.Where(f => f.Sent).Select(f => f.Name));

        private static object ToResponse(Notification n) => new
        {
            n.NotificationId,
            n.Title,
            n.Link,
            n.IsRead,
            n.CreatedAt
        };
    }

    public record CreateNotificationRequest(
        [Required, MaxLength(200)] string Title,
        [MaxLength(255)] string? Link);
}
