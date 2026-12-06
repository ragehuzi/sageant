using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using SageantWebApi.Data;
using SageantWebApi.Data.Entities;

namespace SageantWebApi.Controllers
{
    // reading works with an org or team member token; changes need the org token
    [Authorize]
    [Route("api/sageant/categories")]
    [ApiController]
    public class CategoriesController : ControllerBase
    {
        private readonly AppDbContext _db;

        public CategoriesController(AppDbContext db)
        {
            _db = db;
        }

        // org id from the token; our tokens always have it
        private long OrgId => long.Parse(User.FindFirstValue("org_id")!);

        // GET api/sageant/categories  (flat list; the frontend builds the tree)
        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var categories = await _db.Categories
                .AsNoTracking()
                .Where(c => c.OrgId == OrgId)
                .OrderBy(c => c.CategoryName)
                .Select(c => new
                {
                    c.CategoryId,
                    c.CategoryName,
                    c.ParentCategoryId,
                    productCount = c.Products.Count,
                    c.CreatedAt
                })
                .ToListAsync();

            return Ok(categories);
        }

        // POST api/sageant/categories
        // body: { "categoryName": "Shoes", "parentCategoryId": 3 }  (parent is optional)
        [Authorize(Policy = "OrgOnly")]
        [HttpPost]
        public async Task<IActionResult> Create([FromBody] CreateCategoryRequest req)
        {
            var name = req.CategoryName.Trim();
            if (name.Length == 0)
                return BadRequest(new { message = "Category name cannot be empty." });

            // the parent must belong to this organisation
            if (req.ParentCategoryId is not null
                && !await _db.Categories.AnyAsync(c => c.OrgId == OrgId && c.CategoryId == req.ParentCategoryId))
                return BadRequest(new { message = "Parent category not found in this organisation." });

            if (await NameTaken(name, req.ParentCategoryId, null))
                return Conflict(new { message = "A category with this name already exists here." });

            var category = new Category { OrgId = OrgId, CategoryName = name, ParentCategoryId = req.ParentCategoryId };
            _db.Categories.Add(category);

            if (!await TrySave())
                return Conflict(new { message = "A category with this name already exists here." });

            return StatusCode(StatusCodes.Status201Created, ToResponse(category, 0));
        }

        // PATCH api/sageant/categories/{id}
        // body: send only what changes: categoryName, parentCategoryId, removeParent (true = move to top level)
        [Authorize(Policy = "OrgOnly")]
        [HttpPatch("{id:long}")]
        public async Task<IActionResult> Update(long id, [FromBody] UpdateCategoryRequest req)
        {
            var category = await _db.Categories.FirstOrDefaultAsync(c => c.OrgId == OrgId && c.CategoryId == id);
            if (category is null)
                return NotFound(new { message = "Category not found." });

            var removeParent = req.RemoveParent == true;
            if (req.CategoryName is null && req.ParentCategoryId is null && !removeParent)
                return BadRequest(new { message = "Nothing to update." });
            if (req.ParentCategoryId is not null && removeParent)
                return BadRequest(new { message = "Send parentCategoryId or removeParent, not both." });

            var newName = category.CategoryName;
            if (req.CategoryName is not null)
            {
                newName = req.CategoryName.Trim();
                if (newName.Length == 0)
                    return BadRequest(new { message = "Category name cannot be empty." });
            }

            var newParent = category.ParentCategoryId;
            if (removeParent)
                newParent = null;
            else if (req.ParentCategoryId is not null)
            {
                newParent = req.ParentCategoryId;

                // the parent must be in this org, and not this category or one of its own sub-categories
                var all = await _db.Categories.AsNoTracking()
                    .Where(c => c.OrgId == OrgId)
                    .Select(c => new { c.CategoryId, c.ParentCategoryId })
                    .ToListAsync();
                if (all.All(c => c.CategoryId != newParent))
                    return BadRequest(new { message = "Parent category not found in this organisation." });
                if (Branch(id, all.Select(c => (c.CategoryId, c.ParentCategoryId)).ToList()).Contains(newParent.Value))
                    return BadRequest(new { message = "A category cannot be moved under itself or its own sub-category." });
            }

            if (await NameTaken(newName, newParent, id))
                return Conflict(new { message = "A category with this name already exists here." });

            category.CategoryName = newName;
            category.ParentCategoryId = newParent;

            if (!await TrySave())
                return Conflict(new { message = "A category with this name already exists here." });

            var productCount = await _db.Products.CountAsync(p => p.OrgId == OrgId && p.CategoryId == id);
            return Ok(ToResponse(category, productCount));
        }

        // DELETE api/sageant/categories/{id}
        // deletes the category and all its sub-categories; blocked while any product uses one of them
        [Authorize(Policy = "OrgOnly")]
        [HttpDelete("{id:long}")]
        public async Task<IActionResult> Delete(long id)
        {
            var all = await _db.Categories.Where(c => c.OrgId == OrgId).ToListAsync();
            if (all.All(c => c.CategoryId != id))
                return NotFound(new { message = "Category not found." });

            var branchIds = Branch(id, all.Select(c => (c.CategoryId, c.ParentCategoryId)).ToList());

            var used = await _db.Products.CountAsync(p => p.OrgId == OrgId && p.CategoryId != null && branchIds.Contains(p.CategoryId.Value));
            if (used > 0)
                return Conflict(new { message = $"{used} product(s) still use this category or its sub-categories. Move them first." });

            // one SaveChanges, so the whole branch is removed together or not at all
            _db.Categories.RemoveRange(all.Where(c => branchIds.Contains(c.CategoryId)));
            await _db.SaveChangesAsync();
            return NoContent();
        }

        // the category and every sub-category under it, from the flat list
        private static HashSet<long> Branch(long id, List<(long Id, long? ParentId)> all)
        {
            var ids = new HashSet<long> { id };
            var added = true;
            while (added)
            {
                added = false;
                foreach (var c in all)
                    if (c.ParentId is not null && ids.Contains(c.ParentId.Value) && ids.Add(c.Id))
                        added = true;
            }
            return ids;
        }

        // same name (ignoring upper/lower case) under the same parent
        private Task<bool> NameTaken(string name, long? parentId, long? exceptId)
        {
            var lower = name.ToLower();
            return _db.Categories.AnyAsync(c =>
                c.OrgId == OrgId && c.ParentCategoryId == parentId
                && c.CategoryId != exceptId && c.CategoryName.ToLower() == lower);
        }

        private static object ToResponse(Category c, int productCount) => new
        {
            c.CategoryId,
            c.CategoryName,
            c.ParentCategoryId,
            productCount,
            c.CreatedAt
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

    public record CreateCategoryRequest(
        [Required, MaxLength(100)] string CategoryName,
        long? ParentCategoryId);

    public record UpdateCategoryRequest(
        [MaxLength(100)] string? CategoryName,
        long? ParentCategoryId,
        bool? RemoveParent);
}
