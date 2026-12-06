using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SageantWebApi.Data;
using SageantWebApi.Data.Entities;

namespace SageantWebApi.Controllers
{
    // works with an org or team member token (permissions come later)
    [Authorize]
    [Route("api/sageant")]
    [ApiController]
    public class OrderItemsController : ControllerBase
    {
        private readonly AppDbContext _db;

        public OrderItemsController(AppDbContext db)
        {
            _db = db;
        }

        // org id from the token; our tokens always have it
        private long OrgId => long.Parse(User.FindFirstValue("org_id")!);

        // GET api/sageant/orders/{orderId}/items
        [HttpGet("orders/{orderId:long}/items")]
        public async Task<IActionResult> GetList(long orderId)
        {
            if (!await _db.Orders.AnyAsync(o => o.OrgId == OrgId && o.OrderId == orderId))
                return NotFound(new { message = "Order not found." });

            var items = await _db.OrderItems.AsNoTracking()
                .Where(i => i.OrgId == OrgId && i.OrderId == orderId)
                .OrderBy(i => i.OrderItemId)
                .ToListAsync();

            return Ok(items.Select(ToResponse));
        }

        // GET api/sageant/order-items/{id}
        [HttpGet("order-items/{id:long}")]
        public async Task<IActionResult> GetOne(long id)
        {
            var item = await _db.OrderItems.AsNoTracking().FirstOrDefaultAsync(i => i.OrgId == OrgId && i.OrderItemId == id);
            if (item is null)
                return NotFound(new { message = "Order item not found." });

            return Ok(ToResponse(item));
        }

        // POST api/sageant/orders/{orderId}/items
        // body: { "variantId": 12, "quantity": 2 }  or  { "title": "Gift wrap", "quantity": 1, "unitPrice": 200 }
        [HttpPost("orders/{orderId:long}/items")]
        public async Task<IActionResult> Create(long orderId, [FromBody] OrderItemInput req)
        {
            var order = await _db.Orders.FirstOrDefaultAsync(o => o.OrgId == OrgId && o.OrderId == orderId);
            if (order is null)
                return NotFound(new { message = "Order not found." });
            if (IsLocked(order))
                return Conflict(new { message = "Items of a COMPLETED or CANCELLED order cannot be changed." });

            var (item, error) = await BuildItem(_db, OrgId, req);
            if (item is null)
                return BadRequest(new { message = error });

            var items = await _db.OrderItems.Where(i => i.OrgId == OrgId && i.OrderId == orderId).ToListAsync();

            item.OrderId = orderId;
            _db.OrderItems.Add(item);

            // one save: the item and the new order totals
            var totalError = OrdersController.SetTotals(order, items.Append(item));
            if (totalError is not null)
                return BadRequest(new { message = totalError });
            order.UpdatedAt = DateTime.UtcNow;
            await _db.SaveChangesAsync();

            await NotificationsController.Add(_db, OrgId, $"Item \"{item.Title}\" added to order #{orderId}", $"/orders/edit?id={orderId}");

            return StatusCode(StatusCodes.Status201Created, new { item = ToResponse(item), orderTotals = Totals(order) });
        }

        // PATCH api/sageant/order-items/{id}
        // body: send only what changes: title, sku, quantity, unitPrice, discountTotal, removeSku
        [HttpPatch("order-items/{id:long}")]
        public async Task<IActionResult> Update(long id, [FromBody] UpdateOrderItemRequest req)
        {
            var item = await _db.OrderItems.FirstOrDefaultAsync(i => i.OrgId == OrgId && i.OrderItemId == id);
            if (item is null)
                return NotFound(new { message = "Order item not found." });

            var order = await _db.Orders.FirstAsync(o => o.OrgId == OrgId && o.OrderId == item.OrderId);
            if (IsLocked(order))
                return Conflict(new { message = "Items of a COMPLETED or CANCELLED order cannot be changed." });

            var removeSku = req.RemoveSku == true;
            if (req.Title is null && req.Sku is null && req.Quantity is null && req.UnitPrice is null
                && req.DiscountTotal is null && !removeSku)
                return BadRequest(new { message = "Nothing to update." });
            if (req.Sku is not null && removeSku)
                return BadRequest(new { message = "Send sku or removeSku, not both." });

            if (req.Title is not null)
            {
                var title = req.Title.Trim();
                if (title.Length == 0)
                    return BadRequest(new { message = "Title cannot be empty." });
                item.Title = title;
            }

            if (removeSku)
                item.Sku = null;
            else if (req.Sku is not null)
                item.Sku = string.IsNullOrWhiteSpace(req.Sku) ? null : req.Sku.Trim();

            if (req.Quantity is not null)
                item.Quantity = req.Quantity.Value;
            if (req.UnitPrice is not null)
                item.UnitPrice = req.UnitPrice.Value;
            if (req.DiscountTotal is not null)
                item.DiscountTotal = req.DiscountTotal.Value;

            if (item.DiscountTotal > item.Quantity * item.UnitPrice)
                return BadRequest(new { message = "discountTotal cannot be more than quantity x unitPrice." });

            // the item is tracked, so this list already has the new values
            var items = await _db.OrderItems.Where(i => i.OrgId == OrgId && i.OrderId == item.OrderId).ToListAsync();
            var totalError = OrdersController.SetTotals(order, items);
            if (totalError is not null)
                return BadRequest(new { message = totalError });

            order.UpdatedAt = DateTime.UtcNow;
            await _db.SaveChangesAsync();

            var changed = NotificationsController.Fields(
                ("title", req.Title is not null), ("sku", req.Sku is not null || removeSku), ("quantity", req.Quantity is not null),
                ("unitPrice", req.UnitPrice is not null), ("discountTotal", req.DiscountTotal is not null));
            await NotificationsController.Add(_db, OrgId,
                $"Item \"{item.Title}\" of order #{item.OrderId} updated: {changed}", $"/orders/edit?id={item.OrderId}");

            return Ok(new { item = ToResponse(item), orderTotals = Totals(order) });
        }

        // DELETE api/sageant/order-items/{id}
        [HttpDelete("order-items/{id:long}")]
        public async Task<IActionResult> Delete(long id)
        {
            var item = await _db.OrderItems.FirstOrDefaultAsync(i => i.OrgId == OrgId && i.OrderItemId == id);
            if (item is null)
                return NotFound(new { message = "Order item not found." });

            var order = await _db.Orders.FirstAsync(o => o.OrgId == OrgId && o.OrderId == item.OrderId);
            if (IsLocked(order))
                return Conflict(new { message = "Items of a COMPLETED or CANCELLED order cannot be changed." });

            var rest = await _db.OrderItems
                .Where(i => i.OrgId == OrgId && i.OrderId == item.OrderId && i.OrderItemId != id)
                .ToListAsync();

            var totalError = OrdersController.SetTotals(order, rest);
            if (totalError is not null)
                return Conflict(new { message = totalError });

            // one save: the item is removed and the order totals change together
            _db.OrderItems.Remove(item);
            order.UpdatedAt = DateTime.UtcNow;
            await _db.SaveChangesAsync();

            await NotificationsController.Add(_db, OrgId,
                $"Item \"{item.Title}\" removed from order #{item.OrderId}", $"/orders/edit?id={item.OrderId}");
            return NoContent();
        }

        // builds an item; with a variantId, sku, title and price are copied from it unless sent
        internal static async Task<(OrderItem? Item, string? Error)> BuildItem(AppDbContext db, long orgId, OrderItemInput input)
        {
            var sku = input.Sku?.Trim();
            var title = input.Title?.Trim();
            var price = input.UnitPrice;

            if (input.VariantId is not null)
            {
                var variant = await db.ProductVariants.AsNoTracking()
                    .Include(v => v.Product)
                    .FirstOrDefaultAsync(v => v.OrgId == orgId && v.VariantId == input.VariantId);
                if (variant is null)
                    return (null, $"Variant {input.VariantId} not found in this organisation.");

                if (string.IsNullOrEmpty(sku))
                    sku = variant.Sku;
                if (string.IsNullOrEmpty(title))
                    title = variant.Title is null ? variant.Product.Title : $"{variant.Product.Title} - {variant.Title}";
                price ??= variant.Price;
            }

            if (string.IsNullOrEmpty(title))
                return (null, "title is required when there is no variantId.");
            if (price is null)
                return (null, "unitPrice is required when there is no variantId.");

            var quantity = input.Quantity!.Value;
            var discount = input.DiscountTotal ?? 0;
            if (discount > quantity * price.Value)
                return (null, "discountTotal cannot be more than quantity x unitPrice.");

            return (new OrderItem
            {
                OrgId = orgId,
                VariantId = input.VariantId,
                Sku = string.IsNullOrEmpty(sku) ? null : sku,
                Title = title.Length > 255 ? title[..255] : title,
                Quantity = quantity,
                UnitPrice = price.Value,
                DiscountTotal = discount
            }, null);
        }

        // completed and cancelled orders keep their items as they are
        private static bool IsLocked(Order order) => order.OrderStatus is "COMPLETED" or "CANCELLED";

        private static object Totals(Order o) => new { o.Subtotal, o.ShippingTotal, o.DiscountTotal, o.TaxTotal, o.Total };

        internal static object ToResponse(OrderItem i) => new
        {
            i.OrderItemId,
            i.OrderId,
            i.VariantId,
            i.Sku,
            i.Title,
            i.Quantity,
            i.UnitPrice,
            i.DiscountTotal,
            lineTotal = i.LineTotal ?? i.Quantity * i.UnitPrice - i.DiscountTotal,
            i.CreatedAt
        };
    }

    public record OrderItemInput(
        long? VariantId,
        [MaxLength(100)] string? Sku,
        [MaxLength(255)] string? Title,
        [Required, Range(1, int.MaxValue)] int? Quantity,
        [Range(typeof(decimal), "0", "9999999999.99")] decimal? UnitPrice,
        [Range(typeof(decimal), "0", "9999999999.99")] decimal? DiscountTotal);

    public record UpdateOrderItemRequest(
        [MaxLength(255)] string? Title,
        [MaxLength(100)] string? Sku,
        [Range(1, int.MaxValue)] int? Quantity,
        [Range(typeof(decimal), "0", "9999999999.99")] decimal? UnitPrice,
        [Range(typeof(decimal), "0", "9999999999.99")] decimal? DiscountTotal,
        bool? RemoveSku);
}
