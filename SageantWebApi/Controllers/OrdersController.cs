using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SageantWebApi.Data;
using SageantWebApi.Data.Entities;

namespace SageantWebApi.Controllers
{
    // works with an org or team member token (permissions come later)
    [Authorize]
    [Route("api/sageant/orders")]
    [ApiController]
    public class OrdersController : ControllerBase
    {
        private readonly AppDbContext _db;

        // fixed words the database accepts
        private static readonly string[] OrderStatuses = { "PENDING", "CONFIRMED", "SHORTAGE", "CANCELLED", "COMPLETED" };
        private static readonly string[] PaymentStatuses = { "UNPAID", "PARTIAL", "PAID", "REFUNDED" };
        private static readonly string[] PaymentMethods = { "COD", "CARD", "BANK_TRANSFER", "WALLET" };

        public OrdersController(AppDbContext db)
        {
            _db = db;
        }

        // org id from the token; our tokens always have it
        private long OrgId => long.Parse(User.FindFirstValue("org_id")!);

        // GET api/sageant/orders?orderStatus=&paymentStatus=&customerId=&page=&pageSize=
        // newest first
        [HttpGet]
        public async Task<IActionResult> GetList(
            [FromQuery] string? orderStatus = null,
            [FromQuery] string? paymentStatus = null,
            [FromQuery] long? customerId = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20)
        {
            var query = _db.Orders.AsNoTracking().Where(o => o.OrgId == OrgId);

            if (!string.IsNullOrWhiteSpace(orderStatus))
            {
                var value = orderStatus.Trim().ToUpper();
                if (!OrderStatuses.Contains(value))
                    return BadRequest(new { message = "orderStatus must be PENDING, CONFIRMED, SHORTAGE, CANCELLED or COMPLETED." });
                query = query.Where(o => o.OrderStatus == value);
            }

            if (!string.IsNullOrWhiteSpace(paymentStatus))
            {
                var value = paymentStatus.Trim().ToUpper();
                if (!PaymentStatuses.Contains(value))
                    return BadRequest(new { message = "paymentStatus must be UNPAID, PARTIAL, PAID or REFUNDED." });
                query = query.Where(o => o.PaymentStatus == value);
            }

            if (customerId is not null)
                query = query.Where(o => o.CustomerId == customerId);

            if (page < 1)
                return BadRequest(new { message = "page must be 1 or more." });
            if (pageSize < 1 || pageSize > 50)
                return BadRequest(new { message = "pageSize must be between 1 and 50." });

            var totalCount = await query.CountAsync();

            var items = await query
                .OrderByDescending(o => o.CreatedAt).ThenByDescending(o => o.OrderId)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .Select(o => new
                {
                    o.OrderId,
                    o.CustomerId,
                    customerName = o.Customer == null ? null : o.Customer.FullName,
                    o.OrderStatus,
                    o.PaymentStatus,
                    o.PaymentMethod,
                    o.Currency,
                    o.Total,
                    itemCount = o.OrderItems.Count,
                    o.PlacedAt,
                    o.CreatedAt
                })
                .ToListAsync();

            return Ok(new { page, pageSize, totalCount, items });
        }

        // GET api/sageant/orders/{id}  (with items and customer)
        [HttpGet("{id:long}")]
        public async Task<IActionResult> GetOne(long id)
        {
            var order = await _db.Orders.AsNoTracking()
                .Include(o => o.OrderItems)
                .FirstOrDefaultAsync(o => o.OrgId == OrgId && o.OrderId == id);
            if (order is null)
                return NotFound(new { message = "Order not found." });

            return Ok(await ToResponse(order, order.OrderItems));
        }

        // POST api/sageant/orders
        // body: customerId, orderStatus, paymentStatus, paymentMethod, currency, shippingTotal, discountTotal, taxTotal,
        //       shippingAddress (object), note, placedAt, items [ { variantId, sku, title, quantity, unitPrice, discountTotal } ]
        [HttpPost]
        public async Task<IActionResult> Create([FromBody] CreateOrderRequest req)
        {
            var orderStatus = string.IsNullOrWhiteSpace(req.OrderStatus) ? "PENDING" : req.OrderStatus.Trim().ToUpper();
            if (!OrderStatuses.Contains(orderStatus))
                return BadRequest(new { message = "orderStatus must be PENDING, CONFIRMED, SHORTAGE, CANCELLED or COMPLETED." });

            var paymentStatus = string.IsNullOrWhiteSpace(req.PaymentStatus) ? "UNPAID" : req.PaymentStatus.Trim().ToUpper();
            if (!PaymentStatuses.Contains(paymentStatus))
                return BadRequest(new { message = "paymentStatus must be UNPAID, PARTIAL, PAID or REFUNDED." });

            string? paymentMethod = null;
            if (!string.IsNullOrWhiteSpace(req.PaymentMethod))
            {
                paymentMethod = req.PaymentMethod.Trim().ToUpper();
                if (!PaymentMethods.Contains(paymentMethod))
                    return BadRequest(new { message = "paymentMethod must be COD, CARD, BANK_TRANSFER or WALLET." });
            }

            if (req.ShippingAddress is not null && req.ShippingAddress.Value.ValueKind != JsonValueKind.Object)
                return BadRequest(new { message = "shippingAddress must be a JSON object." });

            if (req.CustomerId is not null
                && !await _db.Customers.AnyAsync(c => c.OrgId == OrgId && c.CustomerId == req.CustomerId))
                return BadRequest(new { message = "Customer not found in this organisation." });

            // currency: the one sent, else the organisation's currency
            var currency = string.IsNullOrWhiteSpace(req.Currency)
                ? await _db.Organisations.Where(o => o.OrgId == OrgId).Select(o => o.Currency).FirstAsync()
                : req.Currency.Trim().ToUpper();

            var order = new Order
            {
                OrgId = OrgId,
                CustomerId = req.CustomerId,
                OrderStatus = orderStatus,
                PaymentStatus = paymentStatus,
                PaymentMethod = paymentMethod,
                Currency = currency,
                ShippingTotal = req.ShippingTotal ?? 0,
                DiscountTotal = req.DiscountTotal ?? 0,
                TaxTotal = req.TaxTotal ?? 0,
                ShippingAddress = req.ShippingAddress?.GetRawText(),
                Note = string.IsNullOrWhiteSpace(req.Note) ? null : req.Note.Trim(),
                PlacedAt = req.PlacedAt is null ? DateTime.UtcNow : ToUtc(req.PlacedAt.Value)
            };

            foreach (var input in req.Items!)
            {
                var (item, error) = await OrderItemsController.BuildItem(_db, OrgId, input);
                if (item is null)
                    return BadRequest(new { message = error });
                order.OrderItems.Add(item);
            }

            var totalError = SetTotals(order, order.OrderItems);
            if (totalError is not null)
                return BadRequest(new { message = totalError });

            // one save: the order and all its items, or nothing
            _db.Orders.Add(order);
            await _db.SaveChangesAsync();

            await NotificationsController.Add(_db, OrgId,
                $"Order #{order.OrderId} created (total {order.Currency} {order.Total:N2})", $"/orders/edit?id={order.OrderId}");

            return StatusCode(StatusCodes.Status201Created, await ToResponse(order, order.OrderItems));
        }

        // PATCH api/sageant/orders/{id}
        // send only what changes; subtotal and total are recalculated by the server
        [HttpPatch("{id:long}")]
        public async Task<IActionResult> Update(long id, [FromBody] UpdateOrderRequest req)
        {
            var order = await _db.Orders.FirstOrDefaultAsync(o => o.OrgId == OrgId && o.OrderId == id);
            if (order is null)
                return NotFound(new { message = "Order not found." });

            var removeCustomer = req.RemoveCustomer == true;
            var removeMethod = req.RemovePaymentMethod == true;
            var removeAddress = req.RemoveShippingAddress == true;
            var removeNote = req.RemoveNote == true;
            var removePlacedAt = req.RemovePlacedAt == true;

            if (req.CustomerId is null && req.OrderStatus is null && req.PaymentStatus is null && req.PaymentMethod is null
                && req.Currency is null && req.ShippingTotal is null && req.DiscountTotal is null && req.TaxTotal is null
                && req.ShippingAddress is null && req.Note is null && req.PlacedAt is null
                && !removeCustomer && !removeMethod && !removeAddress && !removeNote && !removePlacedAt)
                return BadRequest(new { message = "Nothing to update." });

            if ((req.CustomerId is not null && removeCustomer) || (req.PaymentMethod is not null && removeMethod)
                || (req.ShippingAddress is not null && removeAddress) || (req.Note is not null && removeNote)
                || (req.PlacedAt is not null && removePlacedAt))
                return BadRequest(new { message = "Send a value or its remove flag, not both." });

            if (req.OrderStatus is not null)
            {
                var value = req.OrderStatus.Trim().ToUpper();
                if (!OrderStatuses.Contains(value))
                    return BadRequest(new { message = "orderStatus must be PENDING, CONFIRMED, SHORTAGE, CANCELLED or COMPLETED." });
                order.OrderStatus = value;
            }

            if (req.PaymentStatus is not null)
            {
                var value = req.PaymentStatus.Trim().ToUpper();
                if (!PaymentStatuses.Contains(value))
                    return BadRequest(new { message = "paymentStatus must be UNPAID, PARTIAL, PAID or REFUNDED." });
                order.PaymentStatus = value;
            }

            if (removeMethod)
                order.PaymentMethod = null;
            else if (req.PaymentMethod is not null)
            {
                var value = req.PaymentMethod.Trim().ToUpper();
                if (!PaymentMethods.Contains(value))
                    return BadRequest(new { message = "paymentMethod must be COD, CARD, BANK_TRANSFER or WALLET." });
                order.PaymentMethod = value;
            }

            if (req.ShippingAddress is not null)
            {
                if (req.ShippingAddress.Value.ValueKind != JsonValueKind.Object)
                    return BadRequest(new { message = "shippingAddress must be a JSON object." });
                order.ShippingAddress = req.ShippingAddress.Value.GetRawText();
            }
            else if (removeAddress)
                order.ShippingAddress = null;

            if (removeCustomer)
                order.CustomerId = null;
            else if (req.CustomerId is not null)
            {
                if (!await _db.Customers.AnyAsync(c => c.OrgId == OrgId && c.CustomerId == req.CustomerId))
                    return BadRequest(new { message = "Customer not found in this organisation." });
                order.CustomerId = req.CustomerId;
            }

            if (req.Currency is not null)
                order.Currency = req.Currency.Trim().ToUpper();
            if (req.ShippingTotal is not null)
                order.ShippingTotal = req.ShippingTotal.Value;
            if (req.DiscountTotal is not null)
                order.DiscountTotal = req.DiscountTotal.Value;
            if (req.TaxTotal is not null)
                order.TaxTotal = req.TaxTotal.Value;

            if (removeNote)
                order.Note = null;
            else if (req.Note is not null)
                order.Note = string.IsNullOrWhiteSpace(req.Note) ? null : req.Note.Trim();

            if (removePlacedAt)
                order.PlacedAt = null;
            else if (req.PlacedAt is not null)
                order.PlacedAt = ToUtc(req.PlacedAt.Value);

            // totals come from the items plus shipping, tax and discount
            var items = await _db.OrderItems.AsNoTracking().Where(i => i.OrgId == OrgId && i.OrderId == id).ToListAsync();
            var totalError = SetTotals(order, items);
            if (totalError is not null)
                return BadRequest(new { message = totalError });

            order.UpdatedAt = DateTime.UtcNow;
            await _db.SaveChangesAsync();

            var changed = NotificationsController.Fields(
                ("customer", req.CustomerId is not null || removeCustomer), ("orderStatus", req.OrderStatus is not null),
                ("paymentStatus", req.PaymentStatus is not null), ("paymentMethod", req.PaymentMethod is not null || removeMethod),
                ("currency", req.Currency is not null), ("shippingTotal", req.ShippingTotal is not null),
                ("discountTotal", req.DiscountTotal is not null), ("taxTotal", req.TaxTotal is not null),
                ("shippingAddress", req.ShippingAddress is not null || removeAddress), ("note", req.Note is not null || removeNote),
                ("placedAt", req.PlacedAt is not null || removePlacedAt));
            await NotificationsController.Add(_db, OrgId, $"Order #{id} updated: {changed}", $"/orders/edit?id={id}");

            return Ok(await ToResponse(order, items));
        }

        // DELETE api/sageant/orders/{id}
        // deletes the order and its items; only PENDING or CANCELLED orders
        [HttpDelete("{id:long}")]
        public async Task<IActionResult> Delete(long id)
        {
            var order = await _db.Orders.FirstOrDefaultAsync(o => o.OrgId == OrgId && o.OrderId == id);
            if (order is null)
                return NotFound(new { message = "Order not found." });

            if (order.OrderStatus is not ("PENDING" or "CANCELLED"))
                return Conflict(new { message = "Only PENDING or CANCELLED orders can be deleted." });

            var items = await _db.OrderItems.Where(i => i.OrgId == OrgId && i.OrderId == id).ToListAsync();

            // one save, so the order and its items go together
            _db.OrderItems.RemoveRange(items);
            _db.Orders.Remove(order);
            await _db.SaveChangesAsync();

            await NotificationsController.Add(_db, OrgId, $"Order #{id} deleted");
            return NoContent();
        }

        // subtotal = sum of line totals; total = subtotal + shipping + tax - discount; returns an error text if total is below 0
        internal static string? SetTotals(Order order, IEnumerable<OrderItem> items)
        {
            var subtotal = items.Sum(i => i.Quantity * i.UnitPrice - i.DiscountTotal);
            var total = subtotal + order.ShippingTotal + order.TaxTotal - order.DiscountTotal;
            if (total < 0)
                return "The order discount is more than the order amount.";

            order.Subtotal = subtotal;
            order.Total = total;
            return null;
        }

        // dates from the client must be UTC for the database
        private static DateTime ToUtc(DateTime value) =>
            value.Kind == DateTimeKind.Unspecified ? DateTime.SpecifyKind(value, DateTimeKind.Utc) : value.ToUniversalTime();

        private async Task<object> ToResponse(Order o, IEnumerable<OrderItem> items)
        {
            object? customer = null;
            if (o.CustomerId is not null)
                customer = await _db.Customers.AsNoTracking()
                    .Where(c => c.OrgId == OrgId && c.CustomerId == o.CustomerId)
                    .Select(c => new { c.CustomerId, c.FullName, c.Email, c.PhoneE164 })
                    .FirstOrDefaultAsync();

            return new
            {
                o.OrderId,
                o.CustomerId,
                customer,
                o.ShopifyOrderId,
                o.OrderStatus,
                o.PaymentStatus,
                o.PaymentMethod,
                o.Currency,
                o.Subtotal,
                o.ShippingTotal,
                o.DiscountTotal,
                o.TaxTotal,
                o.Total,
                shippingAddress = o.ShippingAddress is null ? (JsonElement?)null : JsonSerializer.Deserialize<JsonElement>(o.ShippingAddress),
                o.Note,
                o.PlacedAt,
                o.CreatedAt,
                o.UpdatedAt,
                items = items.OrderBy(i => i.OrderItemId).Select(OrderItemsController.ToResponse)
            };
        }
    }

    public record CreateOrderRequest(
        long? CustomerId,
        [MaxLength(20)] string? OrderStatus,
        [MaxLength(20)] string? PaymentStatus,
        [MaxLength(20)] string? PaymentMethod,
        [StringLength(3, MinimumLength = 3)] string? Currency,
        [Range(typeof(decimal), "0", "9999999999.99")] decimal? ShippingTotal,
        [Range(typeof(decimal), "0", "9999999999.99")] decimal? DiscountTotal,
        [Range(typeof(decimal), "0", "9999999999.99")] decimal? TaxTotal,
        JsonElement? ShippingAddress,
        string? Note,
        DateTime? PlacedAt,
        [Required, MinLength(1)] List<OrderItemInput>? Items);

    public record UpdateOrderRequest(
        long? CustomerId,
        [MaxLength(20)] string? OrderStatus,
        [MaxLength(20)] string? PaymentStatus,
        [MaxLength(20)] string? PaymentMethod,
        [StringLength(3, MinimumLength = 3)] string? Currency,
        [Range(typeof(decimal), "0", "9999999999.99")] decimal? ShippingTotal,
        [Range(typeof(decimal), "0", "9999999999.99")] decimal? DiscountTotal,
        [Range(typeof(decimal), "0", "9999999999.99")] decimal? TaxTotal,
        JsonElement? ShippingAddress,
        string? Note,
        DateTime? PlacedAt,
        bool? RemoveCustomer,
        bool? RemovePaymentMethod,
        bool? RemoveShippingAddress,
        bool? RemoveNote,
        bool? RemovePlacedAt);
}
