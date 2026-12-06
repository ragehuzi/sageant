using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using System.Text.Json;
using Azure.Storage.Blobs;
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
    [Route("api/sageant/products")]
    [ApiController]
    public class ProductsController : ControllerBase
    {
        private readonly AppDbContext _db;
        private readonly IConfiguration _config;
        private readonly ILogger<ProductsController> _logger;

        public ProductsController(AppDbContext db, IConfiguration config, ILogger<ProductsController> logger)
        {
            _db = db;
            _config = config;
            _logger = logger;
        }

        // org id from the token; our tokens always have it
        private long OrgId => long.Parse(User.FindFirstValue("org_id")!);

        // GET api/sageant/products?search=&categoryId=&status=&sku=&minPrice=&maxPrice=&inStock=&outOfStock=&page=&pageSize=&sortBy=&sortDir=
        [HttpGet]
        public async Task<IActionResult> GetList(
            [FromQuery] string? search = null,
            [FromQuery] long? categoryId = null,
            [FromQuery] string? status = null,
            [FromQuery] string? sku = null,
            [FromQuery] decimal? minPrice = null,
            [FromQuery] decimal? maxPrice = null,
            [FromQuery] bool? inStock = null,
            [FromQuery] bool? outOfStock = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20,
            [FromQuery] string? sortBy = null,
            [FromQuery] string? sortDir = null)
        {
            // only fixed words are accepted, never column names from the client
            var statusValue = string.IsNullOrWhiteSpace(status) ? "ACTIVE" : status.Trim().ToUpper();
            if (statusValue is not ("ACTIVE" or "DRAFT" or "ARCHIVED"))
                return BadRequest(new { message = "status must be ACTIVE, DRAFT or ARCHIVED." });

            var sortByValue = string.IsNullOrWhiteSpace(sortBy) ? "title" : sortBy.Trim().ToLower();
            if (sortByValue is not ("title" or "price" or "createdat"))
                return BadRequest(new { message = "sortBy must be title, price or createdAt." });

            var sortDirValue = string.IsNullOrWhiteSpace(sortDir) ? "asc" : sortDir.Trim().ToLower();
            if (sortDirValue is not ("asc" or "desc"))
                return BadRequest(new { message = "sortDir must be asc or desc." });

            if (page < 1)
                return BadRequest(new { message = "page must be 1 or more." });
            if (pageSize < 1 || pageSize > 50)
                return BadRequest(new { message = "pageSize must be between 1 and 50." });

            var orgId = OrgId;

            // variants that match the sku, price and stock filters
            // a variant with no inventory row counts as available = 0
            var variantQuery = _db.ProductVariants.AsNoTracking().Where(v => v.OrgId == orgId);
            var hasVariantFilter = false;

            if (!string.IsNullOrWhiteSpace(sku))
            {
                var skuValue = sku.Trim();
                variantQuery = variantQuery.Where(v => v.Sku == skuValue);
                hasVariantFilter = true;
            }
            if (minPrice is not null)
            {
                variantQuery = variantQuery.Where(v => v.Price >= minPrice);
                hasVariantFilter = true;
            }
            if (maxPrice is not null)
            {
                variantQuery = variantQuery.Where(v => v.Price <= maxPrice);
                hasVariantFilter = true;
            }
            if (inStock == true)
            {
                variantQuery = variantQuery.Where(v => v.InventoryLevel != null && v.InventoryLevel.Available > 0);
                hasVariantFilter = true;
            }
            if (outOfStock == true)
            {
                variantQuery = variantQuery.Where(v => v.InventoryLevel == null || v.InventoryLevel.Available == 0);
                hasVariantFilter = true;
            }

            // products of this org
            var productQuery = _db.Products.AsNoTracking()
                .Where(p => p.OrgId == orgId && p.Status == statusValue);

            if (categoryId is not null)
                productQuery = productQuery.Where(p => p.CategoryId == categoryId);

            // search: product title or any of its variant skus, ignoring upper/lower case
            if (!string.IsNullOrWhiteSpace(search))
            {
                var text = search.Trim().ToLower();
                productQuery = productQuery.Where(p =>
                    p.Title.ToLower().Contains(text)
                    || p.ProductVariants.Any(v => v.Sku.ToLower().Contains(text)));
            }

            // with a variant filter, keep only products that have at least one matching variant
            if (hasVariantFilter)
                productQuery = productQuery.Where(p => variantQuery.Any(v => v.ProductId == p.ProductId));

            var totalCount = await productQuery.CountAsync();

            // price sort uses the product's lowest variant price; productId keeps paging stable
            var descending = sortDirValue == "desc";
            IOrderedQueryable<Data.Entities.Product> ordered = sortByValue switch
            {
                "price" => descending
                    ? productQuery.OrderByDescending(p => p.ProductVariants.Min(v => (decimal?)v.Price))
                    : productQuery.OrderBy(p => p.ProductVariants.Min(v => (decimal?)v.Price)),
                "createdat" => descending
                    ? productQuery.OrderByDescending(p => p.CreatedAt)
                    : productQuery.OrderBy(p => p.CreatedAt),
                _ => descending
                    ? productQuery.OrderByDescending(p => p.Title)
                    : productQuery.OrderBy(p => p.Title)
            };

            var products = await ordered
                .ThenBy(p => p.ProductId)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .Select(p => new { p.ProductId, p.Title, p.Description, p.Status, p.CategoryId, p.Specifications, p.CreatedAt })
                .ToListAsync();

            // matching variants of the products on this page
            var productIds = products.Select(p => p.ProductId).ToList();
            var variants = await variantQuery
                .Where(v => productIds.Contains(v.ProductId))
                .OrderBy(v => v.Sku)
                .Select(v => new
                {
                    v.ProductId,
                    v.VariantId,
                    v.Sku,
                    v.Title,
                    v.Price,
                    v.Attributes,
                    OnHand = v.InventoryLevel == null ? 0 : v.InventoryLevel.OnHand,
                    Reserved = v.InventoryLevel == null ? 0 : v.InventoryLevel.Reserved,
                    Available = v.InventoryLevel == null ? 0 : (v.InventoryLevel.Available ?? 0)
                })
                .ToListAsync();

            var variantsByProduct = variants.ToLookup(v => v.ProductId);

            // images of the products on this page (product images and variant images)
            var imageRows = await _db.ProductImages
                .AsNoTracking()
                .Where(i => i.OrgId == orgId && productIds.Contains(i.ProductId))
                .OrderBy(i => i.SortOrder).ThenBy(i => i.ImageId)
                .Select(i => new { i.ImageId, i.ProductId, i.VariantId, i.StorageKey, i.IsPrimary, i.SortOrder })
                .ToListAsync();

            var productImages = imageRows.Where(i => i.VariantId == null).ToLookup(i => i.ProductId);
            var variantImages = imageRows.Where(i => i.VariantId != null).ToLookup(i => i.VariantId!.Value);

            var items = products.Select(p => new
            {
                p.ProductId,
                p.Title,
                p.Description,
                p.Status,
                p.CategoryId,
                specifications = JsonSerializer.Deserialize<JsonElement>(p.Specifications),
                p.CreatedAt,
                images = productImages[p.ProductId].Select(i => new
                {
                    i.ImageId,
                    imageUrl = ImageUrl(i.StorageKey),
                    i.IsPrimary,
                    i.SortOrder
                }),
                variants = variantsByProduct[p.ProductId].Select(v => new
                {
                    v.VariantId,
                    v.Sku,
                    v.Title,
                    v.Price,
                    attributes = JsonSerializer.Deserialize<JsonElement>(v.Attributes),
                    stock = new { v.OnHand, v.Reserved, v.Available },
                    images = variantImages[v.VariantId].Select(i => new
                    {
                        i.ImageId,
                        imageUrl = ImageUrl(i.StorageKey),
                        i.IsPrimary,
                        i.SortOrder
                    })
                })
            }).ToList();

            return Ok(new { page, pageSize, totalCount, items });
        }

        // POST api/sageant/products
        // body: { "title": "Running Shoe", "description": "..", "categoryId": 2, "status": "DRAFT", "specifications": { "brand": "X" } }
        [Authorize(Policy = "OrgOnly")]
        [HttpPost]
        public async Task<IActionResult> Create([FromBody] CreateProductRequest req)
        {
            var title = req.Title.Trim();
            if (title.Length == 0)
                return BadRequest(new { message = "Title cannot be empty." });

            var status = string.IsNullOrWhiteSpace(req.Status) ? "ACTIVE" : req.Status.Trim().ToUpper();
            if (status is not ("ACTIVE" or "DRAFT" or "ARCHIVED"))
                return BadRequest(new { message = "status must be ACTIVE, DRAFT or ARCHIVED." });

            if (req.Specifications is not null && req.Specifications.Value.ValueKind != JsonValueKind.Object)
                return BadRequest(new { message = "specifications must be a JSON object." });

            // the category must belong to this organisation
            if (req.CategoryId is not null
                && !await _db.Categories.AnyAsync(c => c.OrgId == OrgId && c.CategoryId == req.CategoryId))
                return BadRequest(new { message = "Category not found in this organisation." });

            var product = new Product
            {
                OrgId = OrgId,
                CategoryId = req.CategoryId,
                Title = title,
                Description = string.IsNullOrWhiteSpace(req.Description) ? null : req.Description.Trim(),
                Status = status,
                Specifications = req.Specifications?.GetRawText() ?? "{}"
            };
            _db.Products.Add(product);
            await _db.SaveChangesAsync();

            await NotificationsController.Add(_db, OrgId, $"Product \"{product.Title}\" created", $"/inventory/products/edit?id={product.ProductId}");

            return StatusCode(StatusCodes.Status201Created, ToResponse(product));
        }

        // PATCH api/sageant/products/{id}
        // body: send only what changes: title, description, categoryId, status, specifications, removeDescription, removeCategory
        [Authorize(Policy = "OrgOnly")]
        [HttpPatch("{id:long}")]
        public async Task<IActionResult> Update(long id, [FromBody] UpdateProductRequest req)
        {
            var product = await _db.Products.FirstOrDefaultAsync(p => p.OrgId == OrgId && p.ProductId == id);
            if (product is null)
                return NotFound(new { message = "Product not found." });

            var removeDescription = req.RemoveDescription == true;
            var removeCategory = req.RemoveCategory == true;
            if (req.Title is null && req.Description is null && req.CategoryId is null && req.Status is null
                && req.Specifications is null && !removeDescription && !removeCategory)
                return BadRequest(new { message = "Nothing to update." });
            if (req.Description is not null && removeDescription)
                return BadRequest(new { message = "Send description or removeDescription, not both." });
            if (req.CategoryId is not null && removeCategory)
                return BadRequest(new { message = "Send categoryId or removeCategory, not both." });

            if (req.Title is not null)
            {
                var title = req.Title.Trim();
                if (title.Length == 0)
                    return BadRequest(new { message = "Title cannot be empty." });
                product.Title = title;
            }

            if (req.Status is not null)
            {
                var status = req.Status.Trim().ToUpper();
                if (status is not ("ACTIVE" or "DRAFT" or "ARCHIVED"))
                    return BadRequest(new { message = "status must be ACTIVE, DRAFT or ARCHIVED." });
                product.Status = status;
            }

            if (req.Specifications is not null)
            {
                if (req.Specifications.Value.ValueKind != JsonValueKind.Object)
                    return BadRequest(new { message = "specifications must be a JSON object." });
                product.Specifications = req.Specifications.Value.GetRawText();
            }

            if (removeDescription)
                product.Description = null;
            else if (req.Description is not null)
                product.Description = string.IsNullOrWhiteSpace(req.Description) ? null : req.Description.Trim();

            if (removeCategory)
                product.CategoryId = null;
            else if (req.CategoryId is not null)
            {
                if (!await _db.Categories.AnyAsync(c => c.OrgId == OrgId && c.CategoryId == req.CategoryId))
                    return BadRequest(new { message = "Category not found in this organisation." });
                product.CategoryId = req.CategoryId;
            }

            product.UpdatedAt = DateTime.UtcNow;
            await _db.SaveChangesAsync();

            var changed = NotificationsController.Fields(
                ("title", req.Title is not null), ("description", req.Description is not null || removeDescription),
                ("category", req.CategoryId is not null || removeCategory), ("status", req.Status is not null),
                ("specifications", req.Specifications is not null));
            await NotificationsController.Add(_db, OrgId, $"Product \"{product.Title}\" updated: {changed}", $"/inventory/products/edit?id={id}");

            return Ok(ToResponse(product));
        }

        // DELETE api/sageant/products/{id}
        // deletes the product and its images; blocked while it still has variants
        [Authorize(Policy = "OrgOnly")]
        [HttpDelete("{id:long}")]
        public async Task<IActionResult> Delete(long id)
        {
            var product = await _db.Products.FirstOrDefaultAsync(p => p.OrgId == OrgId && p.ProductId == id);
            if (product is null)
                return NotFound(new { message = "Product not found." });

            var variantCount = await _db.ProductVariants.CountAsync(v => v.OrgId == OrgId && v.ProductId == id);
            if (variantCount > 0)
                return Conflict(new { message = $"This product still has {variantCount} variant(s). Delete them first." });

            var images = await _db.ProductImages.Where(i => i.OrgId == OrgId && i.ProductId == id).ToListAsync();
            var keys = images.Select(i => i.StorageKey).ToList();

            // one save, so the product and its image rows go together
            _db.ProductImages.RemoveRange(images);
            _db.Products.Remove(product);
            await _db.SaveChangesAsync();

            // delete the files only after the save worked
            var container = Container();
            foreach (var key in keys)
                await DeleteBlob(container, key);

            await NotificationsController.Add(_db, OrgId, $"Product \"{product.Title}\" deleted");

            return NoContent();
        }

        private static object ToResponse(Product p) => new
        {
            p.ProductId,
            p.Title,
            p.Description,
            p.Status,
            p.CategoryId,
            specifications = JsonSerializer.Deserialize<JsonElement>(p.Specifications),
            p.CreatedAt,
            p.UpdatedAt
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

    public record CreateProductRequest(
        [Required, MaxLength(255)] string Title,
        string? Description,
        long? CategoryId,
        [MaxLength(20)] string? Status,
        JsonElement? Specifications);

    public record UpdateProductRequest(
        [MaxLength(255)] string? Title,
        string? Description,
        long? CategoryId,
        [MaxLength(20)] string? Status,
        JsonElement? Specifications,
        bool? RemoveDescription,
        bool? RemoveCategory);
}
