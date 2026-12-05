using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SageantWebApi.Data;
using SageantWebApi.Integrations;

namespace SageantWebApi.Controllers
{
    // One call for the dashboard. Each part is only included when the role can read it.
    [Authorize]
    [Route("api/sageant/dashboard")]
    [ApiController]
    public class DashboardController : ControllerBase
    {
        private readonly AppDbContext _db;
        private readonly SampleStore _store;
        private readonly IShopifyClient _shopify;
        private readonly IWhatsAppClient _whatsApp;

        public DashboardController(AppDbContext db, SampleStore store, IShopifyClient shopify, IWhatsAppClient whatsApp)
        {
            _db = db;
            _store = store;
            _shopify = shopify;
            _whatsApp = whatsApp;
        }

        // GET api/sageant/dashboard
        [HttpGet]
        public async Task<IActionResult> Get()
        {
            var canOrders = await Access.Can(User, _db, "orders.read");
            var canStock = await Access.Can(User, _db, "inventory.read");
            var canMessages = await Access.Can(User, _db, "messages.read");
            var canRuns = await Access.Can(User, _db, "agent_runs.read");

            var org = _store.For(Access.OrgId(User));
            lock (org.Gate)
            {
                var today = DateTime.UtcNow.Date;
                return Ok(new
                {
                    // where the data comes from, so the app can label it
                    dataSource = "sample",
                    shopify = _shopify.Mode,
                    whatsApp = _whatsApp.Mode,

                    orders = !canOrders ? null : new
                    {
                        newCount = org.Orders.Count(o => o.Status == "new"),
                        readyCount = org.Orders.Count(o => o.Status == "ready"),
                        shortCount = org.Orders.Count(o => o.Status == "short"),
                        fulfilledCount = org.Orders.Count(o => o.Status == "fulfilled"),
                        shortOrders = org.Orders
                            .Where(o => o.Status == "short")
                            .OrderBy(o => o.PlacedAt)
                            .Take(5)
                            .Select(o => new
                            {
                                o.OrderId,
                                o.OrderNumber,
                                customerName = org.Customers.FirstOrDefault(c => c.CustomerId == o.CustomerId)?.FullName,
                                shortItems = o.Items.Where(i => i.ShortQty > 0).Select(i => i.Name).ToList()
                            })
                            .ToList()
                    },

                    stock = !canStock ? null : new
                    {
                        productCount = org.Products.Count(p => p.IsActive),
                        lowCount = org.Products.Count(p => p.IsActive && InventoryController.StockStatus(p) == "low"),
                        outCount = org.Products.Count(p => p.IsActive && InventoryController.StockStatus(p) == "out"),
                        lowItems = org.Products
                            .Where(p => p.IsActive && InventoryController.StockStatus(p) != "ok")
                            .OrderBy(p => p.Available)
                            .Take(5)
                            .Select(p => new { p.ProductId, p.Sku, p.Name, p.Available, p.ReorderLevel, stockStatus = InventoryController.StockStatus(p) })
                            .ToList(),
                        shortages = InventoryController.Shortages(org)
                    },

                    messages = !canMessages ? null : new
                    {
                        draftCount = org.Messages.Count(m => m.Status == "draft"),
                        sentToday = org.Messages.Count(m => m.Status == "sent" && m.SentAt >= today),
                        failedCount = org.Messages.Count(m => m.Status == "failed")
                    },

                    runs = !canRuns ? null : org.Runs
                        .OrderByDescending(r => r.StartedAt)
                        .Take(5)
                        .Select(r => new { r.RunId, r.RequestText, r.Intent, r.Status, r.Summary, r.StartedAt, stepCount = r.Steps.Count })
                        .ToList()
                });
            }
        }
    }
}
