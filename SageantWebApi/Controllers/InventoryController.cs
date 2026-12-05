using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SageantWebApi.Data;

namespace SageantWebApi.Controllers
{
    // Inventory Agent tools + Inventory page. Uses sample data in memory (no tables yet).
    [Authorize]
    [Route("api/sageant/inventory")]
    [ApiController]
    public class InventoryController : ControllerBase
    {
        private readonly AppDbContext _db;
        private readonly SampleStore _store;

        public InventoryController(AppDbContext db, SampleStore store)
        {
            _db = db;
            _store = store;
        }

        private SampleOrg Org => _store.For(Access.OrgId(User));

        private ObjectResult NoPermission(string code) =>
            StatusCode(StatusCodes.Status403Forbidden, new { message = $"Your role does not include {code}." });

        // GET api/sageant/inventory/products
        [HttpGet("products")]
        public async Task<IActionResult> GetProducts()
        {
            if (!await Access.Can(User, _db, "inventory.read"))
                return NoPermission("inventory.read");

            var org = Org;
            lock (org.Gate)
                return Ok(org.Products.OrderBy(p => p.Sku).Select(ProductRow).ToList());
        }

        // GET api/sageant/inventory/products/{id}  (product with its last 20 stock changes)
        [HttpGet("products/{id:long}")]
        public async Task<IActionResult> GetProduct(long id)
        {
            if (!await Access.Can(User, _db, "inventory.read"))
                return NoPermission("inventory.read");

            var org = Org;
            lock (org.Gate)
            {
                var p = org.Products.FirstOrDefault(x => x.ProductId == id);
                if (p is null)
                    return NotFound(new { message = "Product not found." });

                var movements = org.Movements
                    .Where(m => m.ProductId == id)
                    .OrderByDescending(m => m.CreatedAt)
                    .Take(20)
                    .Select(m => new
                    {
                        m.MovementId,
                        m.Reason,
                        m.QtyChange,
                        m.Note,
                        m.CreatedBy,
                        m.CreatedAt,
                        orderNumber = org.Orders.FirstOrDefault(o => o.OrderId == m.OrderId)?.OrderNumber
                    })
                    .ToList();

                return Ok(new { product = ProductRow(p), movements });
            }
        }

        // POST api/sageant/inventory/products/{id}/adjust
        // body: { "qtyChange": 10, "reason": "restock", "note": "Supplier delivery" }
        [HttpPost("products/{id:long}/adjust")]
        public async Task<IActionResult> Adjust(long id, [FromBody] AdjustStockRequest req)
        {
            if (!await Access.Can(User, _db, "inventory.update"))
                return NoPermission("inventory.update");

            var reason = req.Reason.Trim().ToLower();
            if (reason != "restock" && reason != "adjustment")
                return BadRequest(new { message = "Reason must be restock or adjustment." });
            if (req.QtyChange == 0)
                return BadRequest(new { message = "Quantity change cannot be 0." });
            if (reason == "restock" && req.QtyChange < 0)
                return BadRequest(new { message = "A restock must add stock." });

            var org = Org;
            lock (org.Gate)
            {
                var p = org.Products.FirstOrDefault(x => x.ProductId == id);
                if (p is null)
                    return NotFound(new { message = "Product not found." });

                // stock on hand can't go below what is already reserved for orders
                if (p.OnHand + req.QtyChange < p.Reserved)
                    return Conflict(new { message = $"On hand can't go below {p.Reserved}, the units reserved for orders." });

                p.OnHand += req.QtyChange;
                p.UpdatedAt = DateTime.UtcNow;
                org.Movements.Add(new SampleMovement
                {
                    MovementId = org.NextMovementId(),
                    ProductId = p.ProductId,
                    Reason = reason,
                    QtyChange = req.QtyChange,
                    Note = string.IsNullOrWhiteSpace(req.Note) ? null : req.Note.Trim(),
                    CreatedBy = Access.Actor(User)
                });

                return Ok(ProductRow(p));
            }
        }

        // GET api/sageant/inventory/shortages  (missing units across short orders, by SKU)
        [HttpGet("shortages")]
        public async Task<IActionResult> GetShortages()
        {
            if (!await Access.Can(User, _db, "inventory.read"))
                return NoPermission("inventory.read");

            var org = Org;
            lock (org.Gate)
                return Ok(Shortages(org));
        }

        // POST api/sageant/inventory/check
        // body: { "orderIds": [4, 5] } or {} for every new or short order
        // Rule: oldest order first; an order is ready only when every item is in stock
        // (then its stock is reserved), otherwise it is short and nothing is reserved.
        [HttpPost("check")]
        public async Task<IActionResult> Check([FromBody] CheckStockRequest req)
        {
            if (!await Access.Can(User, _db, "inventory.update"))
                return NoPermission("inventory.update");

            var org = Org;
            var actor = Access.Actor(User);
            lock (org.Gate)
            {
                var targets = org.Orders
                    .Where(o => (o.Status == "new" || o.Status == "short") &&
                                (req.OrderIds == null || req.OrderIds.Count == 0 || req.OrderIds.Contains(o.OrderId)))
                    .OrderBy(o => o.PlacedAt)
                    .ThenBy(o => o.OrderId)
                    .ToList();

                var results = new List<object>();
                foreach (var order in targets)
                {
                    // units this order would take, per product, while we look at its items
                    var taking = new Dictionary<long, int>();
                    foreach (var item in order.Items)
                    {
                        var p = item.ProductId is null ? null
                            : org.Products.FirstOrDefault(x => x.ProductId == item.ProductId && x.IsActive);
                        if (p is null)
                        {
                            item.ShortQty = item.Quantity;
                            continue;
                        }
                        var left = p.Available - taking.GetValueOrDefault(p.ProductId);
                        item.ShortQty = Math.Max(0, item.Quantity - left);
                        taking[p.ProductId] = taking.GetValueOrDefault(p.ProductId) + Math.Min(item.Quantity, Math.Max(0, left));
                    }

                    if (order.Items.All(i => i.ShortQty == 0))
                    {
                        foreach (var item in order.Items)
                        {
                            var p = org.Products.First(x => x.ProductId == item.ProductId);
                            p.Reserved += item.Quantity;
                            p.UpdatedAt = DateTime.UtcNow;
                            org.Movements.Add(new SampleMovement
                            {
                                MovementId = org.NextMovementId(),
                                ProductId = p.ProductId,
                                OrderId = order.OrderId,
                                Reason = "reserve",
                                QtyChange = item.Quantity,
                                CreatedBy = actor
                            });
                        }
                        order.Status = "ready";
                    }
                    else
                    {
                        order.Status = "short";
                    }
                    order.CheckedAt = DateTime.UtcNow;

                    results.Add(new
                    {
                        order.OrderId,
                        order.OrderNumber,
                        order.Status,
                        shortItems = order.Items.Where(i => i.ShortQty > 0)
                            .Select(i => new { i.Sku, i.Name, i.Quantity, i.ShortQty })
                            .ToList()
                    });
                }

                return Ok(new
                {
                    checkedCount = targets.Count,
                    readyCount = targets.Count(o => o.Status == "ready"),
                    shortCount = targets.Count(o => o.Status == "short"),
                    orders = results
                });
            }
        }

        // ---------- shapes sent to the app ----------

        // ok, low (at or under the reorder level) or out (nothing available)
        public static string StockStatus(SampleProduct p) =>
            p.Available <= 0 ? "out" : p.Available <= p.ReorderLevel ? "low" : "ok";

        private static object ProductRow(SampleProduct p) => new
        {
            p.ProductId,
            p.Sku,
            p.Name,
            p.Price,
            p.IsActive,
            p.OnHand,
            p.Reserved,
            p.Available,
            p.ReorderLevel,
            stockStatus = StockStatus(p),
            p.UpdatedAt
        };

        // call inside lock (org.Gate)
        public static List<object> Shortages(SampleOrg org) =>
            org.Orders
                .Where(o => o.Status == "short")
                .SelectMany(o => o.Items.Where(i => i.ShortQty > 0).Select(i => new { o.OrderId, i }))
                .GroupBy(x => x.i.Sku)
                .Select(g =>
                {
                    var p = org.Product(g.Key);
                    return (object)new
                    {
                        sku = g.Key,
                        name = g.First().i.Name,
                        unitsShort = g.Sum(x => x.i.ShortQty),
                        ordersAffected = g.Select(x => x.OrderId).Distinct().Count(),
                        available = p?.Available ?? 0,
                        productId = p?.ProductId
                    };
                })
                .ToList();
    }

    public record AdjustStockRequest(
        [Range(-100000, 100000)] int QtyChange,
        [Required, MaxLength(20)] string Reason,
        [MaxLength(200)] string? Note);

    public record CheckStockRequest(List<long>? OrderIds);
}
