using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SageantWebApi.Data;
using SageantWebApi.Data.Entities;

namespace SageantWebApi.Controllers
{
    // stock of a variant; changes need the org token
    [Authorize(Policy = "OrgOnly")]
    [Route("api/sageant")]
    [ApiController]
    public class InventoryController : ControllerBase
    {
        // 5 or fewer available is low stock (same number as the dashboard)
        private const int LowStock = 5;

        private readonly AppDbContext _db;

        public InventoryController(AppDbContext db)
        {
            _db = db;
        }

        // org id from the token; our tokens always have it
        private long OrgId => long.Parse(User.FindFirstValue("org_id")!);

        // PATCH api/sageant/variants/{variantId}/stock
        // body: send only what changes: onHand, reserved, costPrice; creates the stock row if the variant has none
        [HttpPatch("variants/{variantId:long}/stock")]
        public async Task<IActionResult> Update(long variantId, [FromBody] UpdateStockRequest req)
        {
            if (req.OnHand is null && req.Reserved is null && req.CostPrice is null)
                return BadRequest(new { message = "Nothing to update." });

            var variant = await _db.ProductVariants.AsNoTracking()
                .Where(v => v.OrgId == OrgId && v.VariantId == variantId)
                .Select(v => new { v.Sku, v.ProductId })
                .FirstOrDefaultAsync();
            if (variant is null)
                return NotFound(new { message = "Variant not found." });

            var stock = await _db.InventoryLevels.FirstOrDefaultAsync(i => i.OrgId == OrgId && i.VariantId == variantId);
            if (stock is null)
            {
                stock = new InventoryLevel { OrgId = OrgId, VariantId = variantId };
                _db.InventoryLevels.Add(stock);
            }

            if (req.OnHand is not null) stock.OnHand = req.OnHand.Value;
            if (req.Reserved is not null) stock.Reserved = req.Reserved.Value;
            if (req.CostPrice is not null) stock.CostPrice = req.CostPrice.Value;
            stock.UpdatedAt = DateTime.UtcNow;

            await _db.SaveChangesAsync();

            var link = $"/inventory/variants/edit?product={variant.ProductId}&id={variantId}";
            var available = stock.OnHand - stock.Reserved;
            await NotificationsController.Add(_db, OrgId,
                $"Stock of {variant.Sku} updated: on hand {stock.OnHand}, reserved {stock.Reserved}", link);
            if (available <= LowStock)
                await NotificationsController.Add(_db, OrgId, $"Low stock: {variant.Sku} has {available} available", link);

            return Ok(new
            {
                stock.VariantId,
                stock.OnHand,
                stock.Reserved,
                available,
                stock.CostPrice,
                stock.UpdatedAt
            });
        }
    }

    public record UpdateStockRequest(
        [Range(0, int.MaxValue)] int? OnHand,
        [Range(0, int.MaxValue)] int? Reserved,
        [Range(typeof(decimal), "0", "9999999999.99")] decimal? CostPrice);
}
