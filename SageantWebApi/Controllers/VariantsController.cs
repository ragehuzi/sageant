using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using SageantWebApi.Data;
using SageantWebApi.Data.Entities;

namespace SageantWebApi.Controllers
{
    // variants of a product; changes need the org token
    [Authorize(Policy = "OrgOnly")]
    [Route("api/sageant")]
    [ApiController]
    public class VariantsController : ControllerBase
    {
        private readonly AppDbContext _db;

        public VariantsController(AppDbContext db)
        {
            _db = db;
        }

        // org id from the token; our tokens always have it
        private long OrgId => long.Parse(User.FindFirstValue("org_id")!);

        // POST api/sageant/products/{productId}/variants
        // body: { "sku": "SHOE-42-BLK", "title": "Size 42 Black", "price": 4500, "attributes": { "size": "42" } }
        [HttpPost("products/{productId:long}/variants")]
        public async Task<IActionResult> Create(long productId, [FromBody] CreateVariantRequest req)
        {
            if (!await _db.Products.AnyAsync(p => p.OrgId == OrgId && p.ProductId == productId))
                return NotFound(new { message = "Product not found." });

            var sku = req.Sku.Trim();
            if (sku.Length == 0)
                return BadRequest(new { message = "SKU cannot be empty." });

            if (req.Attributes is not null && req.Attributes.Value.ValueKind != JsonValueKind.Object)
                return BadRequest(new { message = "attributes must be a JSON object." });

            if (await _db.ProductVariants.AnyAsync(v => v.OrgId == OrgId && v.Sku == sku))
                return Conflict(new { message = "This SKU already exists in your organisation." });

            var variant = new ProductVariant
            {
                OrgId = OrgId,
                ProductId = productId,
                Sku = sku,
                Title = string.IsNullOrWhiteSpace(req.Title) ? null : req.Title.Trim(),
                Price = req.Price!.Value,
                Attributes = req.Attributes?.GetRawText() ?? "{}"
            };
            _db.ProductVariants.Add(variant);

            if (!await TrySave())
                return Conflict(new { message = "This SKU already exists in your organisation." });

            await NotificationsController.Add(_db, OrgId,
                $"Variant {variant.Sku} ({await ProductTitle(productId)}) created", VariantLink(variant));

            return StatusCode(StatusCodes.Status201Created, ToResponse(variant));
        }

        // PATCH api/sageant/variants/{id}
        // body: send only what changes: sku, title, price, attributes, removeTitle
        [HttpPatch("variants/{id:long}")]
        public async Task<IActionResult> Update(long id, [FromBody] UpdateVariantRequest req)
        {
            var variant = await _db.ProductVariants.FirstOrDefaultAsync(v => v.OrgId == OrgId && v.VariantId == id);
            if (variant is null)
                return NotFound(new { message = "Variant not found." });

            var removeTitle = req.RemoveTitle == true;
            if (req.Sku is null && req.Title is null && req.Price is null && req.Attributes is null && !removeTitle)
                return BadRequest(new { message = "Nothing to update." });
            if (req.Title is not null && removeTitle)
                return BadRequest(new { message = "Send title or removeTitle, not both." });

            if (req.Sku is not null)
            {
                var sku = req.Sku.Trim();
                if (sku.Length == 0)
                    return BadRequest(new { message = "SKU cannot be empty." });
                if (await _db.ProductVariants.AnyAsync(v => v.OrgId == OrgId && v.Sku == sku && v.VariantId != id))
                    return Conflict(new { message = "This SKU already exists in your organisation." });
                variant.Sku = sku;
            }

            if (req.Attributes is not null)
            {
                if (req.Attributes.Value.ValueKind != JsonValueKind.Object)
                    return BadRequest(new { message = "attributes must be a JSON object." });
                variant.Attributes = req.Attributes.Value.GetRawText();
            }

            if (req.Price is not null)
                variant.Price = req.Price.Value;

            if (removeTitle)
                variant.Title = null;
            else if (req.Title is not null)
                variant.Title = string.IsNullOrWhiteSpace(req.Title) ? null : req.Title.Trim();

            variant.UpdatedAt = DateTime.UtcNow;

            if (!await TrySave())
                return Conflict(new { message = "This SKU already exists in your organisation." });

            var changed = NotificationsController.Fields(
                ("sku", req.Sku is not null), ("title", req.Title is not null || removeTitle),
                ("price", req.Price is not null), ("attributes", req.Attributes is not null));
            await NotificationsController.Add(_db, OrgId,
                $"Variant {variant.Sku} ({await ProductTitle(variant.ProductId)}) updated: {changed}", VariantLink(variant));

            return Ok(ToResponse(variant));
        }

        // DELETE api/sageant/variants/{id}
        // blocked while the variant has a stock row or images
        [HttpDelete("variants/{id:long}")]
        public async Task<IActionResult> Delete(long id)
        {
            var variant = await _db.ProductVariants.FirstOrDefaultAsync(v => v.OrgId == OrgId && v.VariantId == id);
            if (variant is null)
                return NotFound(new { message = "Variant not found." });

            if (await _db.InventoryLevels.AnyAsync(i => i.OrgId == OrgId && i.VariantId == id))
                return Conflict(new { message = "This variant has a stock record, so it cannot be deleted." });

            var imageCount = await _db.ProductImages.CountAsync(i => i.OrgId == OrgId && i.VariantId == id);
            if (imageCount > 0)
                return Conflict(new { message = $"This variant still has {imageCount} image(s). Delete them first." });

            var productTitle = await ProductTitle(variant.ProductId);

            _db.ProductVariants.Remove(variant);
            await _db.SaveChangesAsync();

            await NotificationsController.Add(_db, OrgId, $"Variant {variant.Sku} ({productTitle}) deleted");
            return NoContent();
        }

        // title of the product, for notification text
        private async Task<string?> ProductTitle(long productId) =>
            await _db.Products.AsNoTracking().Where(p => p.OrgId == OrgId && p.ProductId == productId).Select(p => p.Title).FirstOrDefaultAsync();

        private static string VariantLink(ProductVariant v) => $"/inventory/variants/edit?product={v.ProductId}&id={v.VariantId}";

        private static object ToResponse(ProductVariant v) => new
        {
            v.VariantId,
            v.ProductId,
            v.Sku,
            v.Title,
            v.Price,
            attributes = JsonSerializer.Deserialize<JsonElement>(v.Attributes),
            v.CreatedAt,
            v.UpdatedAt
        };

        // saves; returns false when a unique rule in the database is broken
        private async Task<bool> TrySave()
        {
            try
            {
                await _db.SaveChangesAsync();
                return true;
            }
            catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
            {
                return false;
            }
        }
    }

    public record CreateVariantRequest(
        [Required, MaxLength(100)] string Sku,
        [MaxLength(255)] string? Title,
        [Required, Range(typeof(decimal), "0", "9999999999.99")] decimal? Price,
        JsonElement? Attributes);

    public record UpdateVariantRequest(
        [MaxLength(100)] string? Sku,
        [MaxLength(255)] string? Title,
        [Range(typeof(decimal), "0", "9999999999.99")] decimal? Price,
        JsonElement? Attributes,
        bool? RemoveTitle);
}
