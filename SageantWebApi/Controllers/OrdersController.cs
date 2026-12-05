using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SageantWebApi.Data;
using SageantWebApi.Integrations;

namespace SageantWebApi.Controllers
{
    // Order Agent tools + Orders page. Uses sample data in memory (no tables yet).
    [Authorize]
    [Route("api/sageant/orders")]
    [ApiController]
    public class OrdersController : ControllerBase
    {
        private static readonly string[] Statuses = ["new", "ready", "short", "fulfilled", "cancelled"];

        private readonly AppDbContext _db;
        private readonly SampleStore _store;
        private readonly IShopifyClient _shopify;

        public OrdersController(AppDbContext db, SampleStore store, IShopifyClient shopify)
        {
            _db = db;
            _store = store;
            _shopify = shopify;
        }

        private SampleOrg Org => _store.For(Access.OrgId(User));

        private ObjectResult NoPermission(string code) =>
            StatusCode(StatusCodes.Status403Forbidden, new { message = $"Your role does not include {code}." });

        // GET api/sageant/orders?status=short  (newest first)
        [HttpGet]
        public async Task<IActionResult> GetAll([FromQuery] string? status)
        {
            if (!await Access.Can(User, _db, "orders.read"))
                return NoPermission("orders.read");
            if (status is not null && !Statuses.Contains(status))
                return BadRequest(new { message = "Unknown status." });

            var org = Org;
            lock (org.Gate)
            {
                var list = org.Orders
                    .Where(o => status == null || o.Status == status)
                    .OrderByDescending(o => o.PlacedAt)
                    .Select(o => new
                    {
                        o.OrderId,
                        o.OrderNumber,
                        o.Source,
                        o.Status,
                        customerName = org.Customers.FirstOrDefault(c => c.CustomerId == o.CustomerId)?.FullName,
                        itemCount = o.Items.Sum(i => i.Quantity),
                        shortCount = o.Items.Sum(i => i.ShortQty),
                        o.Total,
                        o.Currency,
                        tags = o.Tags.ToList(),
                        o.PlacedAt,
                        o.CheckedAt
                    })
                    .ToList();
                return Ok(list);
            }
        }

        // GET api/sageant/orders/{id}  (order with items, customer and its messages)
        [HttpGet("{id:long}")]
        public async Task<IActionResult> GetOne(long id)
        {
            if (!await Access.Can(User, _db, "orders.read"))
                return NoPermission("orders.read");

            var org = Org;
            lock (org.Gate)
            {
                var o = org.Orders.FirstOrDefault(x => x.OrderId == id);
                if (o is null)
                    return NotFound(new { message = "Order not found." });
                return Ok(Detail(org, o));
            }
        }

        // GET api/sageant/orders/by-number/{number}  (for "status of order #1005"; # is optional)
        [HttpGet("by-number/{number}")]
        public async Task<IActionResult> GetByNumber(string number)
        {
            if (!await Access.Can(User, _db, "orders.read"))
                return NoPermission("orders.read");

            var wanted = "#" + number.Trim().TrimStart('#');
            var org = Org;
            lock (org.Gate)
            {
                var o = org.Orders.FirstOrDefault(x => x.OrderNumber == wanted);
                if (o is null)
                    return NotFound(new { message = $"Order {wanted} not found." });
                return Ok(Detail(org, o));
            }
        }

        // POST api/sageant/orders/sync  (load new orders from Shopify; sample mode makes 3)
        [HttpPost("sync")]
        public async Task<IActionResult> Sync()
        {
            if (!await Access.Can(User, _db, "orders.create"))
                return NoPermission("orders.create");

            var orgId = Access.OrgId(User);
            var fetched = await _shopify.FetchNewOrdersAsync(orgId);
            var org = Org;
            lock (org.Gate)
            {
                var added = new List<object>();
                foreach (var s in fetched)
                {
                    // skip orders we already have
                    if (org.Orders.Any(o => o.ShopifyOrderId == s.ShopifyOrderId || o.OrderNumber == s.OrderNumber))
                        continue;

                    var customer = org.Customers.FirstOrDefault(c =>
                        (s.Customer.Phone != null && c.Phone == s.Customer.Phone) ||
                        (s.Customer.Email != null && string.Equals(c.Email, s.Customer.Email, StringComparison.OrdinalIgnoreCase)));
                    if (customer is null)
                    {
                        customer = new SampleCustomer
                        {
                            CustomerId = org.NextCustomerId(),
                            FullName = s.Customer.Name,
                            Email = s.Customer.Email,
                            Phone = s.Customer.Phone
                        };
                        org.Customers.Add(customer);
                    }

                    var order = new SampleOrder
                    {
                        OrderId = org.NextOrderId(),
                        OrderNumber = s.OrderNumber,
                        ShopifyOrderId = s.ShopifyOrderId,
                        Source = _shopify.Mode == "sample" ? "sample" : "shopify",
                        Status = "new",
                        CustomerId = customer.CustomerId,
                        PlacedAt = s.PlacedAt
                    };
                    foreach (var line in s.Lines)
                        order.Items.Add(new SampleOrderItem
                        {
                            ProductId = org.Product(line.Sku)?.ProductId,   // null = unknown SKU
                            Sku = line.Sku,
                            Name = line.Name,
                            Quantity = line.Quantity,
                            UnitPrice = line.UnitPrice
                        });
                    order.Total = order.Items.Sum(i => i.UnitPrice * i.Quantity);
                    org.Orders.Add(order);
                    added.Add(new { order.OrderId, order.OrderNumber, customerName = customer.FullName, order.Total });
                }

                return Ok(new { mode = _shopify.Mode, addedCount = added.Count, orders = added });
            }
        }

        // POST api/sageant/orders/tag
        // body: { "orderIds": [5, 7], "tag": "stock-shortage" }  (also tags them in Shopify)
        [HttpPost("tag")]
        public async Task<IActionResult> Tag([FromBody] TagOrdersRequest req)
        {
            if (!await Access.Can(User, _db, "orders.update"))
                return NoPermission("orders.update");

            var tag = req.Tag.Trim().ToLower();
            if (tag.Length == 0)
                return BadRequest(new { message = "Tag cannot be empty." });

            var org = Org;
            List<long> shopifyIds;
            List<object> tagged;
            lock (org.Gate)
            {
                var orders = org.Orders.Where(o => req.OrderIds.Contains(o.OrderId)).ToList();
                if (orders.Count != req.OrderIds.Distinct().Count())
                    return BadRequest(new { message = "One or more orders do not exist." });

                foreach (var o in orders.Where(o => !o.Tags.Contains(tag)))
                    o.Tags.Add(tag);

                shopifyIds = orders.Where(o => o.ShopifyOrderId != null).Select(o => o.ShopifyOrderId!.Value).ToList();
                tagged = orders.Select(o => (object)new { o.OrderId, o.OrderNumber, tags = o.Tags.ToList() }).ToList();
            }

            await _shopify.TagOrdersAsync(Access.OrgId(User), shopifyIds, tag);
            return Ok(new { mode = _shopify.Mode, tag, orders = tagged });
        }

        // POST api/sageant/orders/{id}/fulfil  (only ready orders; reserved stock leaves the shelf)
        [HttpPost("{id:long}/fulfil")]
        public async Task<IActionResult> Fulfil(long id)
        {
            if (!await Access.Can(User, _db, "orders.update"))
                return NoPermission("orders.update");

            var org = Org;
            lock (org.Gate)
            {
                var o = org.Orders.FirstOrDefault(x => x.OrderId == id);
                if (o is null)
                    return NotFound(new { message = "Order not found." });
                if (o.Status != "ready")
                    return Conflict(new { message = "Only a ready order can be fulfilled." });

                foreach (var item in o.Items)
                {
                    var p = org.Products.First(x => x.ProductId == item.ProductId);
                    p.OnHand -= item.Quantity;
                    p.Reserved -= item.Quantity;
                    p.UpdatedAt = DateTime.UtcNow;
                    org.Movements.Add(new SampleMovement
                    {
                        MovementId = org.NextMovementId(),
                        ProductId = p.ProductId,
                        OrderId = o.OrderId,
                        Reason = "fulfil",
                        QtyChange = -item.Quantity,
                        CreatedBy = Access.Actor(User)
                    });
                }
                o.Status = "fulfilled";
                return Ok(Detail(org, o));
            }
        }

        // POST api/sageant/orders/{id}/cancel  (a ready order gives its reserved stock back)
        [HttpPost("{id:long}/cancel")]
        public async Task<IActionResult> Cancel(long id)
        {
            if (!await Access.Can(User, _db, "orders.delete"))
                return NoPermission("orders.delete");

            var org = Org;
            lock (org.Gate)
            {
                var o = org.Orders.FirstOrDefault(x => x.OrderId == id);
                if (o is null)
                    return NotFound(new { message = "Order not found." });
                if (o.Status is "fulfilled" or "cancelled")
                    return Conflict(new { message = $"A {o.Status} order can't be cancelled." });

                if (o.Status == "ready")
                {
                    foreach (var item in o.Items)
                    {
                        var p = org.Products.First(x => x.ProductId == item.ProductId);
                        p.Reserved -= item.Quantity;
                        p.UpdatedAt = DateTime.UtcNow;
                        org.Movements.Add(new SampleMovement
                        {
                            MovementId = org.NextMovementId(),
                            ProductId = p.ProductId,
                            OrderId = o.OrderId,
                            Reason = "release",
                            QtyChange = -item.Quantity,
                            CreatedBy = Access.Actor(User)
                        });
                    }
                }
                o.Status = "cancelled";
                return Ok(Detail(org, o));
            }
        }

        // call inside lock (org.Gate); the phone is masked, the app never needs the full number
        private static object Detail(SampleOrg org, SampleOrder o)
        {
            var c = org.Customers.FirstOrDefault(x => x.CustomerId == o.CustomerId);
            return new
            {
                o.OrderId,
                o.OrderNumber,
                o.ShopifyOrderId,
                o.Source,
                o.Status,
                o.Total,
                o.Currency,
                tags = o.Tags.ToList(),
                o.PlacedAt,
                o.CheckedAt,
                customer = c is null ? null : new
                {
                    c.CustomerId,
                    c.FullName,
                    c.Email,
                    phone = Mask.Phone(c.Phone),
                    whatsAppOptIn = c.WhatsAppOptIn
                },
                items = o.Items.Select(i => new { i.ProductId, i.Sku, i.Name, i.Quantity, i.UnitPrice, i.ShortQty }).ToList(),
                messages = org.Messages
                    .Where(m => m.OrderId == o.OrderId)
                    .OrderByDescending(m => m.CreatedAt)
                    .Select(m => new { m.MessageId, m.Channel, m.Status, m.CreatedAt, m.SentAt })
                    .ToList()
            };
        }
    }

    public record TagOrdersRequest([Required, MinLength(1)] List<long> OrderIds, [Required, MaxLength(40)] string Tag);
}
