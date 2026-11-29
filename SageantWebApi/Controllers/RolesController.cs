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
    [Authorize]
    [Route("api/sageant/roles")]
    [ApiController]
    public class RolesController : ControllerBase
    {
        private readonly AppDbContext _db;

        public RolesController(AppDbContext db)
        {
            _db = db;
        }

        // org id from the token; our tokens always have it
        private long OrgId => long.Parse(User.FindFirstValue("org_id")!);

        // org token may read any role; a team member only their own current role
        private async Task<bool> CanRead(long roleId)
        {
            if (User.FindFirstValue("kind") != "user")
                return true;
            if (!long.TryParse(User.FindFirstValue("user_id"), out var userId))
                return false;
            return await _db.Users.AnyAsync(u =>
                u.OrgId == OrgId && u.UserId == userId && u.RoleId == roleId && u.IsActive);
        }

        // GET api/sageant/roles
        [Authorize(Policy = "OrgOnly")]
        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var roles = await _db.Roles
                .AsNoTracking()
                .Where(r => r.OrgId == OrgId)
                .OrderBy(r => r.RoleName)
                .Select(r => new
                {
                    r.RoleId,
                    r.RoleName,
                    r.IsSystem,
                    r.CreatedAt,
                    userCount = r.Users.Count
                })
                .ToListAsync();

            return Ok(roles);
        }

        // GET api/sageant/roles/{id}  (role with its permissions)
        [HttpGet("{id:long}")]
        public async Task<IActionResult> GetOne(long id)
        {
            if (!await CanRead(id))
                return Forbid();

            var role = await _db.Roles
                .AsNoTracking()
                .Where(r => r.OrgId == OrgId && r.RoleId == id)
                .Select(r => new
                {
                    r.RoleId,
                    r.RoleName,
                    r.IsSystem,
                    r.CreatedAt,
                    userCount = r.Users.Count,
                    permissions = r.RolePermissions
                        .Select(rp => new { rp.Permission.PermissionId, rp.Permission.Code, rp.Permission.Description })
                        .ToList()
                })
                .FirstOrDefaultAsync();

            return role is null ? NotFound(new { message = "Role not found." }) : Ok(role);
        }

        // POST api/sageant/roles
        // body: { "roleName": "Manager" }
        [Authorize(Policy = "OrgOnly")]
        [HttpPost]
        public async Task<IActionResult> Create([FromBody] RoleRequest req)
        {
            var name = req.RoleName.Trim();
            if (name.Length == 0)
                return BadRequest(new { message = "Role name cannot be empty." });

            if (await _db.Roles.AnyAsync(r => r.OrgId == OrgId && r.RoleName == name))
                return Conflict(new { message = "A role with this name already exists." });

            // roles made by the API are never system roles
            var role = new Role { OrgId = OrgId, RoleName = name, IsSystem = false };
            _db.Roles.Add(role);

            if (!await TrySave())
                return Conflict(new { message = "A role with this name already exists." });

            return StatusCode(StatusCodes.Status201Created,
                new { role.RoleId, role.RoleName, role.IsSystem, role.CreatedAt });
        }

        // PATCH api/sageant/roles/{id}
        // body: { "roleName": "Senior Manager" }
        [Authorize(Policy = "OrgOnly")]
        [HttpPatch("{id:long}")]
        public async Task<IActionResult> Update(long id, [FromBody] RoleRequest req)
        {
            var role = await _db.Roles.FirstOrDefaultAsync(r => r.OrgId == OrgId && r.RoleId == id);
            if (role is null)
                return NotFound(new { message = "Role not found." });
            if (role.IsSystem)
                return Conflict(new { message = "A system role cannot be changed." });

            var name = req.RoleName.Trim();
            if (name.Length == 0)
                return BadRequest(new { message = "Role name cannot be empty." });

            if (await _db.Roles.AnyAsync(r => r.OrgId == OrgId && r.RoleId != id && r.RoleName == name))
                return Conflict(new { message = "A role with this name already exists." });

            role.RoleName = name;
            if (!await TrySave())
                return Conflict(new { message = "A role with this name already exists." });

            return Ok(new { role.RoleId, role.RoleName, role.IsSystem, role.CreatedAt });
        }

        // DELETE api/sageant/roles/{id}
        // blocked for system roles and for roles that still have users
        [Authorize(Policy = "OrgOnly")]
        [HttpDelete("{id:long}")]
        public async Task<IActionResult> Delete(long id)
        {
            var role = await _db.Roles.FirstOrDefaultAsync(r => r.OrgId == OrgId && r.RoleId == id);
            if (role is null)
                return NotFound(new { message = "Role not found." });
            if (role.IsSystem)
                return Conflict(new { message = "A system role cannot be deleted." });
            if (await _db.Users.AnyAsync(u => u.OrgId == OrgId && u.RoleId == id))
                return Conflict(new { message = "Move this role's users to another role first." });

            // its role_permissions rows are removed by the database (ON DELETE CASCADE)
            _db.Roles.Remove(role);
            await _db.SaveChangesAsync();
            return NoContent();
        }

        // GET api/sageant/roles/{id}/permissions
        [HttpGet("{id:long}/permissions")]
        public async Task<IActionResult> GetPermissions(long id)
        {
            if (!await CanRead(id))
                return Forbid();

            if (!await _db.Roles.AnyAsync(r => r.OrgId == OrgId && r.RoleId == id))
                return NotFound(new { message = "Role not found." });

            var permissions = await _db.RolePermissions
                .AsNoTracking()
                .Where(rp => rp.OrgId == OrgId && rp.RoleId == id)
                .OrderBy(rp => rp.Permission.Code)
                .Select(rp => new { rp.Permission.PermissionId, rp.Permission.Code, rp.Permission.Description })
                .ToListAsync();

            return Ok(permissions);
        }

        // PUT api/sageant/roles/{id}/permissions
        // body: { "permissionIds": [1, 4, 7] }  replaces the whole list; [] removes all
        [Authorize(Policy = "OrgOnly")]
        [HttpPut("{id:long}/permissions")]
        public async Task<IActionResult> SetPermissions(long id, [FromBody] SetPermissionsRequest req)
        {
            var role = await _db.Roles.FirstOrDefaultAsync(r => r.OrgId == OrgId && r.RoleId == id);
            if (role is null)
                return NotFound(new { message = "Role not found." });
            if (role.IsSystem)
                return Conflict(new { message = "A system role's permissions cannot be changed." });

            var wanted = req.PermissionIds.Distinct().ToList();

            // every id must be a real permission
            var found = await _db.Permissions.Where(p => wanted.Contains(p.PermissionId)).CountAsync();
            if (found != wanted.Count)
                return BadRequest(new { message = "One or more permission ids do not exist." });

            var current = await _db.RolePermissions
                .Where(rp => rp.OrgId == OrgId && rp.RoleId == id)
                .ToListAsync();

            // remove the ones not wanted, add the missing ones
            _db.RolePermissions.RemoveRange(current.Where(rp => !wanted.Contains(rp.PermissionId)));
            foreach (var pid in wanted.Where(pid => current.All(rp => rp.PermissionId != pid)))
                _db.RolePermissions.Add(new RolePermission { OrgId = OrgId, RoleId = id, PermissionId = pid });

            // one SaveChanges, so all changes save together or none do
            await _db.SaveChangesAsync();

            return await GetPermissions(id);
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

    public record RoleRequest([Required, MaxLength(50)] string RoleName);

    public record SetPermissionsRequest([Required] List<short> PermissionIds);
}
