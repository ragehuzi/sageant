using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using SageantWebApi.Data;
using SageantWebApi.Data.Entities;

namespace SageantWebApi.Controllers
{
    // permissions are one shared list for all organisations
    [Authorize]
    [Route("api/sageant/permissions")]
    [ApiController]
    public class PermissionsController : ControllerBase
    {
        private readonly AppDbContext _db;

        public PermissionsController(AppDbContext db)
        {
            _db = db;
        }

        // GET api/sageant/permissions
        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var permissions = await _db.Permissions
                .AsNoTracking()
                .OrderBy(p => p.Code)
                .Select(p => new { p.PermissionId, p.Code, p.Description })
                .ToListAsync();

            return Ok(permissions);
        }

        // GET api/sageant/permissions/{id}
        [HttpGet("{id:int}")]
        public async Task<IActionResult> GetOne(int id)
        {
            var p = await _db.Permissions.AsNoTracking().FirstOrDefaultAsync(p => p.PermissionId == id);
            return p is null
                ? NotFound(new { message = "Permission not found." })
                : Ok(new { p.PermissionId, p.Code, p.Description });
        }

        // POST api/sageant/permissions
        // body: { "code": "order.edit", "description": "Edit orders" }
        [Authorize(Policy = "OrgOnly")]
        [HttpPost]
        public async Task<IActionResult> Create([FromBody] CreatePermissionRequest req)
        {
            var code = req.Code.Trim().ToLower();
            if (await _db.Permissions.AnyAsync(p => p.Code == code))
                return Conflict(new { message = "This permission code already exists." });

            var permission = new Permission { Code = code, Description = req.Description?.Trim() };
            _db.Permissions.Add(permission);

            if (!await TrySave())
                return Conflict(new { message = "This permission code already exists." });

            return StatusCode(StatusCodes.Status201Created,
                new { permission.PermissionId, permission.Code, permission.Description });
        }

        // PATCH api/sageant/permissions/{id}
        // body: send only what changes: { "code": "...", "description": "..." }
        [Authorize(Policy = "OrgOnly")]
        [HttpPatch("{id:int}")]
        public async Task<IActionResult> Update(int id, [FromBody] UpdatePermissionRequest req)
        {
            var permission = await _db.Permissions.FirstOrDefaultAsync(p => p.PermissionId == id);
            if (permission is null)
                return NotFound(new { message = "Permission not found." });
            if (req.Code is null && req.Description is null)
                return BadRequest(new { message = "Nothing to update." });

            if (req.Code is not null)
            {
                var code = req.Code.Trim().ToLower();
                if (await _db.Permissions.AnyAsync(p => p.PermissionId != id && p.Code == code))
                    return Conflict(new { message = "This permission code already exists." });
                permission.Code = code;
            }

            // empty description clears it
            if (req.Description is not null)
                permission.Description = req.Description.Trim().Length == 0 ? null : req.Description.Trim();

            if (!await TrySave())
                return Conflict(new { message = "This permission code already exists." });

            return Ok(new { permission.PermissionId, permission.Code, permission.Description });
        }

        // DELETE api/sageant/permissions/{id}
        // blocked while any role still uses it
        [Authorize(Policy = "OrgOnly")]
        [HttpDelete("{id:int}")]
        public async Task<IActionResult> Delete(int id)
        {
            var permission = await _db.Permissions.FirstOrDefaultAsync(p => p.PermissionId == id);
            if (permission is null)
                return NotFound(new { message = "Permission not found." });
            if (await _db.RolePermissions.AnyAsync(rp => rp.PermissionId == id))
                return Conflict(new { message = "This permission is still given to a role. Remove it from the roles first." });

            _db.Permissions.Remove(permission);
            await _db.SaveChangesAsync();
            return NoContent();
        }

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

    // codes look like order.edit: small letters, numbers, dots and underscores
    public record CreatePermissionRequest(
        [Required, MaxLength(50), RegularExpression("^[a-zA-Z][a-zA-Z0-9_.]*$", ErrorMessage = "Code must look like order.edit.")] string Code,
        [MaxLength(200)] string? Description);

    public record UpdatePermissionRequest(
        [MaxLength(50), RegularExpression("^[a-zA-Z][a-zA-Z0-9_.]*$", ErrorMessage = "Code must look like order.edit.")] string? Code,
        [MaxLength(200)] string? Description);
}
