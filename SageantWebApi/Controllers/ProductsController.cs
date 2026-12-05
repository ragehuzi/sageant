using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SageantWebApi.Data;

namespace SageantWebApi.Controllers
{
    // works with an org or team member token
    [Authorize]
    [Route("api/sageant/products")]
    [ApiController]
    public class ProductsController : ControllerBase
    {
        private readonly AppDbContext _db;

        public ProductsController(AppDbContext db)
        {
            _db = db;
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
                .Select(p => new { p.ProductId, p.Title, p.Status, p.CategoryId, p.CreatedAt })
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
                    OnHand = v.InventoryLevel == null ? 0 : v.InventoryLevel.OnHand,
                    Reserved = v.InventoryLevel == null ? 0 : v.InventoryLevel.Reserved,
                    Available = v.InventoryLevel == null ? 0 : (v.InventoryLevel.Available ?? 0)
                })
                .ToListAsync();

            var variantsByProduct = variants.ToLookup(v => v.ProductId);

            var items = products.Select(p => new
            {
                p.ProductId,
                p.Title,
                p.Status,
                p.CategoryId,
                p.CreatedAt,
                variants = variantsByProduct[p.ProductId].Select(v => new
                {
                    v.VariantId,
                    v.Sku,
                    v.Title,
                    v.Price,
                    stock = new { v.OnHand, v.Reserved, v.Available }
                })
            });

            return Ok(new { page, pageSize, totalCount, items });
        }
    }
}
