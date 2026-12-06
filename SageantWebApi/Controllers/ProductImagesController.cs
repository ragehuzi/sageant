using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Azure.Storage.Blobs;
using Azure.Storage.Blobs.Models;
using Azure.Storage.Sas;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SageantWebApi.Data;
using SageantWebApi.Data.Entities;

namespace SageantWebApi.Controllers
{
    // reading works with an org or team member token; changes need the org token
    [Authorize]
    [Route("api/sageant")]
    [ApiController]
    public class ProductImagesController : ControllerBase
    {
        private readonly AppDbContext _db;
        private readonly IConfiguration _config;
        private readonly ILogger<ProductImagesController> _logger;

        // allowed image file types and the biggest size (2 MB)
        private static readonly Dictionary<string, string> ImageTypes = new()
        {
            [".png"] = "image/png",
            [".jpg"] = "image/jpeg",
            [".jpeg"] = "image/jpeg",
            [".webp"] = "image/webp"
        };
        private const long MaxImageBytes = 2 * 1024 * 1024;

        public ProductImagesController(AppDbContext db, IConfiguration config, ILogger<ProductImagesController> logger)
        {
            _db = db;
            _config = config;
            _logger = logger;
        }

        // org id from the token; our tokens always have it
        private long OrgId => long.Parse(User.FindFirstValue("org_id")!);

        // GET api/sageant/products/{productId}/images  (product images and all its variant images)
        [HttpGet("products/{productId:long}/images")]
        public async Task<IActionResult> GetList(long productId)
        {
            if (!await _db.Products.AnyAsync(p => p.OrgId == OrgId && p.ProductId == productId))
                return NotFound(new { message = "Product not found." });

            var images = await _db.ProductImages
                .AsNoTracking()
                .Where(i => i.OrgId == OrgId && i.ProductId == productId)
                .OrderBy(i => i.VariantId).ThenBy(i => i.SortOrder).ThenBy(i => i.ImageId)
                .ToListAsync();

            return Ok(images.Select(ToResponse));
        }

        // POST api/sageant/products/{productId}/images
        // form-data: file (required), variantId, isPrimary, sortOrder. No variantId = image of the product.
        [Authorize(Policy = "OrgOnly")]
        [HttpPost("products/{productId:long}/images")]
        public async Task<IActionResult> Upload(
            long productId,
            IFormFile? file,
            [FromForm] long? variantId,
            [FromForm] bool? isPrimary,
            [FromForm] int? sortOrder)
        {
            if (!await _db.Products.AnyAsync(p => p.OrgId == OrgId && p.ProductId == productId))
                return NotFound(new { message = "Product not found." });

            // the variant must belong to this product
            if (variantId is not null
                && !await _db.ProductVariants.AnyAsync(v => v.OrgId == OrgId && v.ProductId == productId && v.VariantId == variantId))
                return BadRequest(new { message = "Variant not found in this product." });

            if (sortOrder is < 0)
                return BadRequest(new { message = "sortOrder must be 0 or more." });

            if (file is null)
                return BadRequest(new { message = "Send the image in the form field 'file'." });

            var ext = Path.GetExtension(file.FileName).ToLower();
            if (!ImageTypes.TryGetValue(ext, out var type) || file.ContentType != type)
                return BadRequest(new { message = "Image must be a png, jpg or webp file." });
            if (file.Length == 0 || file.Length > MaxImageBytes)
                return BadRequest(new { message = "Image must be between 1 byte and 2 MB." });

            var container = Container();

            // a new name each time so nothing is overwritten
            var newKey = $"products/{OrgId}/{productId}/image-{Guid.NewGuid():N}{ext}";
            try
            {
                await using var stream = file.OpenReadStream();
                await container.GetBlobClient(newKey).UploadAsync(stream, new BlobUploadOptions
                {
                    HttpHeaders = new BlobHttpHeaders { ContentType = file.ContentType }
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Image upload failed for product {ProductId}", productId);
                return StatusCode(StatusCodes.Status502BadGateway,
                    new { message = "Image upload failed. Nothing was changed." });
            }

            // images with the same product and variant (variant empty = product images)
            var group = await _db.ProductImages
                .Where(i => i.OrgId == OrgId && i.ProductId == productId && i.VariantId == variantId)
                .ToListAsync();

            // the first image of a group is primary; a new primary replaces the old one
            var makePrimary = isPrimary == true || group.Count == 0;
            if (makePrimary)
                foreach (var other in group)
                    other.IsPrimary = false;

            var image = new ProductImage
            {
                OrgId = OrgId,
                ProductId = productId,
                VariantId = variantId,
                StorageKey = newKey,
                IsPrimary = makePrimary,
                SortOrder = sortOrder ?? 0
            };
            _db.ProductImages.Add(image);

            try
            {
                await _db.SaveChangesAsync();
            }
            catch
            {
                // remove the uploaded file so it is not left behind
                await DeleteBlob(container, newKey);
                throw;
            }

            await NotificationsController.Add(_db, OrgId,
                $"Image added to product \"{await ProductTitle(productId)}\"", $"/inventory/products/edit?id={productId}");

            return StatusCode(StatusCodes.Status201Created, ToResponse(image));
        }

        // PATCH api/sageant/images/{id}
        // body: send only what changes: isPrimary, sortOrder
        [Authorize(Policy = "OrgOnly")]
        [HttpPatch("images/{id:long}")]
        public async Task<IActionResult> Update(long id, [FromBody] UpdateImageRequest req)
        {
            var image = await _db.ProductImages.FirstOrDefaultAsync(i => i.OrgId == OrgId && i.ImageId == id);
            if (image is null)
                return NotFound(new { message = "Image not found." });

            if (req.IsPrimary is null && req.SortOrder is null)
                return BadRequest(new { message = "Nothing to update." });

            if (req.SortOrder is not null)
                image.SortOrder = req.SortOrder.Value;

            if (req.IsPrimary is not null)
            {
                image.IsPrimary = req.IsPrimary.Value;

                // only one primary in the same group
                if (req.IsPrimary == true)
                {
                    var others = await _db.ProductImages
                        .Where(i => i.OrgId == OrgId && i.ProductId == image.ProductId
                            && i.VariantId == image.VariantId && i.ImageId != id)
                        .ToListAsync();
                    foreach (var other in others)
                        other.IsPrimary = false;
                }
            }

            await _db.SaveChangesAsync();

            var changed = NotificationsController.Fields(("isPrimary", req.IsPrimary is not null), ("sortOrder", req.SortOrder is not null));
            await NotificationsController.Add(_db, OrgId,
                $"Image of product \"{await ProductTitle(image.ProductId)}\" updated: {changed}", $"/inventory/products/edit?id={image.ProductId}");

            return Ok(ToResponse(image));
        }

        // DELETE api/sageant/images/{id}
        // if the primary image is deleted, the one with the lowest sortOrder in the group becomes primary
        [Authorize(Policy = "OrgOnly")]
        [HttpDelete("images/{id:long}")]
        public async Task<IActionResult> Delete(long id)
        {
            var image = await _db.ProductImages.FirstOrDefaultAsync(i => i.OrgId == OrgId && i.ImageId == id);
            if (image is null)
                return NotFound(new { message = "Image not found." });

            var key = image.StorageKey;

            if (image.IsPrimary)
            {
                var next = await _db.ProductImages
                    .Where(i => i.OrgId == OrgId && i.ProductId == image.ProductId
                        && i.VariantId == image.VariantId && i.ImageId != id)
                    .OrderBy(i => i.SortOrder).ThenBy(i => i.ImageId)
                    .FirstOrDefaultAsync();
                if (next is not null)
                    next.IsPrimary = true;
            }

            _db.ProductImages.Remove(image);
            await _db.SaveChangesAsync();

            // delete the file only after the save worked
            await DeleteBlob(Container(), key);

            await NotificationsController.Add(_db, OrgId,
                $"Image removed from product \"{await ProductTitle(image.ProductId)}\"", $"/inventory/products/edit?id={image.ProductId}");
            return NoContent();
        }

        // title of the product, for notification text
        private async Task<string?> ProductTitle(long productId) =>
            await _db.Products.AsNoTracking().Where(p => p.OrgId == OrgId && p.ProductId == productId).Select(p => p.Title).FirstOrDefaultAsync();

        private object ToResponse(ProductImage i) => new
        {
            i.ImageId,
            i.ProductId,
            i.VariantId,
            i.StorageKey,
            imageUrl = ImageUrl(i.StorageKey),
            i.IsPrimary,
            i.SortOrder,
            i.CreatedAt
        };

        private BlobContainerClient Container() =>
            new(_config["ImageStorage:ConnectionString"], _config["ImageStorage:Container"]);

        // makes a read-only image link that stops working after 24 hours
        private string? ImageUrl(string? key)
        {
            if (string.IsNullOrEmpty(key))
                return null;

            try
            {
                var blob = Container().GetBlobClient(key);
                if (!blob.CanGenerateSasUri)
                    return null;
                return blob.GenerateSasUri(BlobSasPermissions.Read, DateTimeOffset.UtcNow.AddHours(24)).ToString();
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Image link failed for key {Key}", key);
                return null;
            }
        }

        // removes a file; a failure is only logged
        private async Task DeleteBlob(BlobContainerClient container, string? key)
        {
            if (string.IsNullOrEmpty(key))
                return;

            try
            {
                await container.GetBlobClient(key).DeleteIfExistsAsync();
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Image delete failed: {Key}", key);
            }
        }
    }

    public record UpdateImageRequest(
        bool? IsPrimary,
        [Range(0, int.MaxValue)] int? SortOrder);
}
