using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Azure.Storage.Blobs;
using Azure.Storage.Blobs.Models;
using Azure.Storage.Sas;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using SageantWebApi.Data;
using SageantWebApi.Data.Entities;

namespace SageantWebApi.Controllers
{
    [Authorize]
    [Route("api/sageant/users")]
    [ApiController]
    public class UsersController : ControllerBase
    {
        private readonly AppDbContext _db;
        private readonly IConfiguration _config;
        private readonly ILogger<UsersController> _logger;

        // allowed photo file types and the biggest size (2 MB)
        private static readonly Dictionary<string, string> PhotoTypes = new()
        {
            [".png"] = "image/png",
            [".jpg"] = "image/jpeg",
            [".jpeg"] = "image/jpeg",
            [".webp"] = "image/webp"
        };
        private const long MaxPhotoBytes = 2 * 1024 * 1024;

        public UsersController(AppDbContext db, IConfiguration config, ILogger<UsersController> logger)
        {
            _db = db;
            _config = config;
            _logger = logger;
        }

        // org id from the token; our tokens always have it
        private long OrgId => long.Parse(User.FindFirstValue("org_id")!);

        // GET api/sageant/users  (active and deactivated users)
        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var users = await _db.Users
                .AsNoTracking()
                .Include(u => u.Role)
                .Where(u => u.OrgId == OrgId)
                .OrderBy(u => u.FullName)
                .ToListAsync();

            return Ok(users.Select(ToResponse));
        }

        // GET api/sageant/users/{id}
        [HttpGet("{id:long}")]
        public async Task<IActionResult> GetOne(long id)
        {
            var user = await LoadUser(id);
            return user is null ? NotFound(new { message = "User not found." }) : Ok(ToResponse(user));
        }

        // POST api/sageant/users
        // body: { "fullName": "Ali Khan", "email": "ali@shop.com", "password": "12345678", "roleId": 2, "phone": "+923001234567" }
        [HttpPost]
        public async Task<IActionResult> Create([FromBody] CreateUserRequest req)
        {
            var fullName = req.FullName.Trim();
            if (fullName.Length == 0)
                return BadRequest(new { message = "Full name cannot be empty." });

            // the role must belong to this organisation
            if (!await _db.Roles.AnyAsync(r => r.OrgId == OrgId && r.RoleId == req.RoleId))
                return BadRequest(new { message = "Role not found in this organisation." });

            // user emails are unique across all organisations
            var email = req.Email.Trim().ToLower();
            if (await _db.Users.AnyAsync(u => u.Email.ToLower() == email))
                return Conflict(new { message = "Email already registered." });

            var user = new User
            {
                OrgId = OrgId,
                RoleId = req.RoleId,
                FullName = fullName,
                Email = email,
                Phone = string.IsNullOrWhiteSpace(req.Phone) ? null : req.Phone.Trim(),
                PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.Password),
                IsActive = true
            };
            _db.Users.Add(user);

            if (!await TrySave())
                return Conflict(new { message = "Email already registered." });

            return StatusCode(StatusCodes.Status201Created, ToResponse((await LoadUser(user.UserId))!));
        }

        // PATCH api/sageant/users/{id}
        // body: send only what changes: fullName, email, phone ("" clears it), password, roleId, isActive
        [HttpPatch("{id:long}")]
        public async Task<IActionResult> Update(long id, [FromBody] UpdateUserRequest req)
        {
            var user = await _db.Users.FirstOrDefaultAsync(u => u.OrgId == OrgId && u.UserId == id);
            if (user is null)
                return NotFound(new { message = "User not found." });

            if (req.FullName is null && req.Email is null && req.Phone is null && req.Password is null
                && req.RoleId is null && req.IsActive is null)
                return BadRequest(new { message = "Nothing to update." });

            if (req.FullName is not null)
            {
                if (req.FullName.Trim().Length == 0)
                    return BadRequest(new { message = "Full name cannot be empty." });
                user.FullName = req.FullName.Trim();
            }

            if (req.Email is not null)
            {
                var email = req.Email.Trim().ToLower();
                if (await _db.Users.AnyAsync(u => u.UserId != id && u.Email.ToLower() == email))
                    return Conflict(new { message = "Email already registered." });
                user.Email = email;
            }

            if (req.RoleId is not null)
            {
                if (!await _db.Roles.AnyAsync(r => r.OrgId == OrgId && r.RoleId == req.RoleId))
                    return BadRequest(new { message = "Role not found in this organisation." });
                user.RoleId = req.RoleId.Value;
            }

            // empty phone clears it
            if (req.Phone is not null)
                user.Phone = req.Phone.Trim().Length == 0 ? null : req.Phone.Trim();

            if (req.Password is not null)
                user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.Password);

            if (req.IsActive is not null)
                user.IsActive = req.IsActive.Value;

            if (!await TrySave())
                return Conflict(new { message = "Email already registered." });

            return Ok(ToResponse((await LoadUser(id))!));
        }

        // DELETE api/sageant/users/{id}
        // does not remove the row; it only deactivates the user
        [HttpDelete("{id:long}")]
        public async Task<IActionResult> Delete(long id)
        {
            var user = await _db.Users.FirstOrDefaultAsync(u => u.OrgId == OrgId && u.UserId == id);
            if (user is null)
                return NotFound(new { message = "User not found." });

            user.IsActive = false;
            await _db.SaveChangesAsync();
            return NoContent();
        }

        // POST api/sageant/users/{id}/photo
        // form-data: photo (file). Replaces any old photo.
        [HttpPost("{id:long}/photo")]
        public async Task<IActionResult> UploadPhoto(long id, IFormFile? photo)
        {
            var user = await _db.Users.FirstOrDefaultAsync(u => u.OrgId == OrgId && u.UserId == id);
            if (user is null)
                return NotFound(new { message = "User not found." });

            if (photo is null)
                return BadRequest(new { message = "Send the image in the form field 'photo'." });

            var ext = Path.GetExtension(photo.FileName).ToLower();
            if (!PhotoTypes.TryGetValue(ext, out var type) || photo.ContentType != type)
                return BadRequest(new { message = "Photo must be a png, jpg or webp image." });
            if (photo.Length == 0 || photo.Length > MaxPhotoBytes)
                return BadRequest(new { message = "Photo must be between 1 byte and 2 MB." });

            var container = Container();

            // a new name each time so the old file is not overwritten
            var newKey = $"users/{OrgId}/{id}/photo-{Guid.NewGuid():N}{ext}";
            try
            {
                await using var stream = photo.OpenReadStream();
                await container.GetBlobClient(newKey).UploadAsync(stream, new BlobUploadOptions
                {
                    HttpHeaders = new BlobHttpHeaders { ContentType = photo.ContentType }
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Photo upload failed for user {UserId}", id);
                return StatusCode(StatusCodes.Status502BadGateway,
                    new { message = "Photo upload failed. Nothing was changed." });
            }

            var oldKey = user.ProfileImageStorageKey;
            user.ProfileImageStorageKey = newKey;
            await _db.SaveChangesAsync();

            // delete the old file only after the save worked
            await DeleteBlob(container, oldKey);

            return Ok(ToResponse((await LoadUser(id))!));
        }

        // DELETE api/sageant/users/{id}/photo
        [HttpDelete("{id:long}/photo")]
        public async Task<IActionResult> RemovePhoto(long id)
        {
            var user = await _db.Users.FirstOrDefaultAsync(u => u.OrgId == OrgId && u.UserId == id);
            if (user is null)
                return NotFound(new { message = "User not found." });

            var oldKey = user.ProfileImageStorageKey;
            if (oldKey is not null)
            {
                user.ProfileImageStorageKey = null;
                await _db.SaveChangesAsync();
                await DeleteBlob(Container(), oldKey);
            }

            return Ok(ToResponse((await LoadUser(id))!));
        }

        // one user of this org, with the role name
        private Task<User?> LoadUser(long id)
        {
            return _db.Users
                .AsNoTracking()
                .Include(u => u.Role)
                .FirstOrDefaultAsync(u => u.OrgId == OrgId && u.UserId == id);
        }

        // safe user fields, never the password hash
        private object ToResponse(User u) => new
        {
            u.UserId,
            u.FullName,
            u.Email,
            u.Phone,
            u.RoleId,
            roleName = u.Role.RoleName,
            u.ProfileImageStorageKey,
            profileImageUrl = PhotoUrl(u.ProfileImageStorageKey),
            u.IsActive,
            u.LastLoginAt,
            u.CreatedAt
        };

        private BlobContainerClient Container() =>
            new(_config["ImageStorage:ConnectionString"], _config["ImageStorage:Container"]);

        // makes a read-only photo link that stops working after 24 hours
        private string? PhotoUrl(string? key)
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
                _logger.LogError(ex, "Photo link failed for key {Key}", key);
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
                _logger.LogError(ex, "Photo delete failed: {Key}", key);
            }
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

    public record CreateUserRequest(
        [Required, MaxLength(150)] string FullName,
        [Required, EmailAddress, MaxLength(150)] string Email,
        [Required, MinLength(8), MaxLength(100)] string Password,
        [Required] long RoleId,
        [MaxLength(20), RegularExpression(@"^[0-9+\-\s()]*$", ErrorMessage = "Phone can have digits, +, -, spaces and brackets.")] string? Phone);

    public record UpdateUserRequest(
        [MaxLength(150)] string? FullName,
        [EmailAddress, MaxLength(150)] string? Email,
        [MaxLength(20), RegularExpression(@"^[0-9+\-\s()]*$", ErrorMessage = "Phone can have digits, +, -, spaces and brackets.")] string? Phone,
        [MinLength(8), MaxLength(100)] string? Password,
        long? RoleId,
        bool? IsActive);
}
