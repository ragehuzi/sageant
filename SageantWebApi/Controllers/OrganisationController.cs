using System.ComponentModel.DataAnnotations;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Azure.Storage.Blobs;
using Azure.Storage.Blobs.Models;
using Azure.Storage.Sas;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Npgsql;
using SageantWebApi.Data;
using SageantWebApi.Data.Entities;

namespace SageantWebApi.Controllers
{
    [Route("api/sageant/organisation")]
    [ApiController]
    public class OrganisationController : ControllerBase
    {
        private readonly AppDbContext _db;
        private readonly IConfiguration _config;
        private readonly ILogger<OrganisationController> _logger;

        // allowed logo file types and the biggest size (2 MB)
        private static readonly Dictionary<string, string> LogoTypes = new()
        {
            [".png"] = "image/png",
            [".jpg"] = "image/jpeg",
            [".jpeg"] = "image/jpeg",
            [".webp"] = "image/webp"
        };
        private const long MaxLogoBytes = 2 * 1024 * 1024;

        public OrganisationController(AppDbContext db, IConfiguration config, ILogger<OrganisationController> logger)
        {
            _db = db;
            _config = config;
            _logger = logger;
        }

        // POST api/sageant/organisation/signup
        // form-data: email, password, name, website (optional), logo (optional file)
        [AllowAnonymous]
        [HttpPost("signup")]
        public async Task<IActionResult> Signup([FromForm] SignupRequest req)
        {
            var email = req.Email.Trim().ToLower();

            // check the logo first, before anything is saved
            var logoExt = "";
            if (req.Logo is not null)
            {
                logoExt = Path.GetExtension(req.Logo.FileName).ToLower();
                if (!LogoTypes.TryGetValue(logoExt, out var type) || req.Logo.ContentType != type)
                    return BadRequest(new { message = "Logo must be a png, jpg or webp image." });
                if (req.Logo.Length == 0 || req.Logo.Length > MaxLogoBytes)
                    return BadRequest(new { message = "Logo must be between 1 byte and 2 MB." });
            }

            if (await _db.Organisations.AnyAsync(o => o.Email.ToLower() == email))
                return Conflict(new { message = "Email already registered." });

            // currency and timezone come from the database defaults
            var org = new Organisation
            {
                Email = email,
                Name = req.Name.Trim(),
                Website = req.Website?.Trim(),
                PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.Password)
            };
            _db.Organisations.Add(org);

            try
            {
                await _db.SaveChangesAsync();
            }
            // two signups at the same moment: the unique index stops the second one
            catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
            {
                return Conflict(new { message = "Email already registered." });
            }

            // the account is saved; a failed logo upload does not undo it
            string? logoMessage = null;
            if (req.Logo is not null)
            {
                try
                {
                    var key = $"organisations/{org.OrgId}/logo{logoExt}";
                    var container = new BlobContainerClient(
                        _config["ImageStorage:ConnectionString"], _config["ImageStorage:Container"]);
                    await using var stream = req.Logo.OpenReadStream();
                    await container.GetBlobClient(key).UploadAsync(stream, new BlobUploadOptions
                    {
                        HttpHeaders = new BlobHttpHeaders { ContentType = req.Logo.ContentType }
                    });

                    org.LogoStorageKey = key;
                    org.UpdatedAt = DateTime.UtcNow;
                    await _db.SaveChangesAsync();
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Logo upload failed for org {OrgId}", org.OrgId);
                    logoMessage = "Account created, but the logo upload failed. You can add the logo later.";
                }
            }

            return StatusCode(StatusCodes.Status201Created, new
            {
                org.OrgId,
                org.Name,
                org.Website,
                org.LogoStorageKey,
                org.Currency,
                org.Timezone,
                message = logoMessage
            });
        }

        // POST api/sageant/organisation/login
        // body: { "email": "shop@example.com", "password": "MyPassword123" }
        [AllowAnonymous]
        [HttpPost("login")]
        public async Task<IActionResult> Verify([FromBody] VerifyRequest req)
        {
            // email match ignores upper/lower case
            var email = req.Email.Trim().ToLower();
            var org = await _db.Organisations
                .AsNoTracking()
                .FirstOrDefaultAsync(o => o.Email.ToLower() == email);

            // same message for every failure, so it doesn't reveal which field was wrong
            if (org is null || !BCrypt.Net.BCrypt.Verify(req.Password, org.PasswordHash))
                return Unauthorized(new { message = "Invalid email or password." });

            var (token, expiresAt) = CreateToken(org.OrgId, org.Name);

            return Ok(new
            {
                org.OrgId,
                org.Name,
                org.LogoStorageKey,
                logoUrl = LogoUrl(org.LogoStorageKey),
                org.Currency,
                org.Timezone,
                token,
                expiresAt
            });
        }

        // GET api/sageant/organisation/list
        // open to anyone: id, name and logo link, for the sign-in dropdown
        [AllowAnonymous]
        [HttpGet("list")]
        public async Task<IActionResult> List()
        {
            var orgs = await _db.Organisations
                .AsNoTracking()
                .OrderBy(o => o.Name)
                .Select(o => new { o.OrgId, o.Name, o.LogoStorageKey })
                .ToListAsync();

            // logo link is made here, after the query, because the database cannot make it
            return Ok(orgs.Select(o => new { o.OrgId, o.Name, logoUrl = LogoUrl(o.LogoStorageKey) }));
        }

        // GET api/sageant/organisation/me
        // header: Authorization: Bearer <org token>
        [Authorize(Policy = "OrgOnly")]
        [HttpGet("me")]
        public async Task<IActionResult> Me()
        {
            // org id comes from the token, never from the request
            if (!long.TryParse(User.FindFirstValue("org_id"), out var orgId))
                return Unauthorized();

            var org = await _db.Organisations
                .AsNoTracking()
                .FirstOrDefaultAsync(o => o.OrgId == orgId);

            if (org is null)
                return Unauthorized();

            return Ok(new
            {
                org.OrgId,
                org.Name,
                org.LogoStorageKey,
                logoUrl = LogoUrl(org.LogoStorageKey),
                org.Currency,
                org.Timezone
            });
        }

        // PATCH api/sageant/organisation/{id}
        // header: Authorization: Bearer <token>
        // form-data: send only the fields to change: name, email, password, currentPassword,
        // website, removeWebsite, logo (file), removeLogo, timezone, currency
        [Authorize(Policy = "OrgOnly")]
        [HttpPatch("{id:long}")]
        public async Task<IActionResult> Update(long id, [FromForm] UpdateOrganisationRequest req)
        {
            // only the owner of the token can change this org
            if (!long.TryParse(User.FindFirstValue("org_id"), out var tokenOrgId))
                return Unauthorized();
            if (tokenOrgId != id)
                return Forbid();

            var org = await _db.Organisations.FirstOrDefaultAsync(o => o.OrgId == id);
            if (org is null)
                return NotFound(new { message = "Organisation not found." });

            var removeWebsite = req.RemoveWebsite == true;
            var removeLogo = req.RemoveLogo == true;

            // nothing sent means nothing to do
            if (req.Name is null && req.Email is null && req.Password is null && req.Website is null
                && req.Logo is null && req.Timezone is null && req.Currency is null && !removeWebsite && !removeLogo)
                return BadRequest(new { message = "Nothing to update." });

            if (req.Website is not null && removeWebsite)
                return BadRequest(new { message = "Send website or removeWebsite, not both." });
            if (req.Logo is not null && removeLogo)
                return BadRequest(new { message = "Send logo or removeLogo, not both." });

            if (req.Name is not null && string.IsNullOrWhiteSpace(req.Name))
                return BadRequest(new { message = "Name cannot be empty." });

            // timezone must be a real one, like Asia/Karachi
            if (req.Timezone is not null && !TimeZoneInfo.TryFindSystemTimeZoneById(req.Timezone.Trim(), out _))
                return BadRequest(new { message = "Timezone is not valid. Example: Asia/Karachi." });

            // check the new logo before anything is changed
            var logoExt = "";
            if (req.Logo is not null)
            {
                logoExt = Path.GetExtension(req.Logo.FileName).ToLower();
                if (!LogoTypes.TryGetValue(logoExt, out var type) || req.Logo.ContentType != type)
                    return BadRequest(new { message = "Logo must be a png, jpg or webp image." });
                if (req.Logo.Length == 0 || req.Logo.Length > MaxLogoBytes)
                    return BadRequest(new { message = "Logo must be between 1 byte and 2 MB." });
            }

            // email or password change needs the current password too
            if (req.Email is not null || req.Password is not null)
            {
                if (string.IsNullOrEmpty(req.CurrentPassword)
                    || !BCrypt.Net.BCrypt.Verify(req.CurrentPassword, org.PasswordHash))
                    return BadRequest(new { message = "Current password is missing or wrong." });
            }

            string? newEmail = null;
            if (req.Email is not null)
            {
                newEmail = req.Email.Trim().ToLower();
                if (await _db.Organisations.AnyAsync(o => o.OrgId != id && o.Email.ToLower() == newEmail))
                    return Conflict(new { message = "Email already registered." });
            }

            var container = new BlobContainerClient(
                _config["ImageStorage:ConnectionString"], _config["ImageStorage:Container"]);

            // upload the new logo first; a new name each time so the old file is not overwritten
            string? newLogoKey = null;
            if (req.Logo is not null)
            {
                try
                {
                    newLogoKey = $"organisations/{id}/logo-{Guid.NewGuid():N}{logoExt}";
                    await using var stream = req.Logo.OpenReadStream();
                    await container.GetBlobClient(newLogoKey).UploadAsync(stream, new BlobUploadOptions
                    {
                        HttpHeaders = new BlobHttpHeaders { ContentType = req.Logo.ContentType }
                    });
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Logo upload failed for org {OrgId}", id);
                    return StatusCode(StatusCodes.Status502BadGateway,
                        new { message = "Logo upload failed. Nothing was changed." });
                }
            }

            // apply only the fields that were sent
            var oldLogoKey = org.LogoStorageKey;
            if (req.Name is not null) org.Name = req.Name.Trim();
            if (newEmail is not null) org.Email = newEmail;
            if (req.Password is not null) org.PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.Password);
            if (req.Website is not null) org.Website = req.Website.Trim();
            if (removeWebsite) org.Website = null;
            if (newLogoKey is not null) org.LogoStorageKey = newLogoKey;
            if (removeLogo) org.LogoStorageKey = null;
            if (req.Timezone is not null) org.Timezone = req.Timezone.Trim();
            if (req.Currency is not null) org.Currency = req.Currency.ToUpper();
            org.UpdatedAt = DateTime.UtcNow;

            try
            {
                await _db.SaveChangesAsync();
            }
            catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
            {
                // save failed, so remove the logo we just uploaded
                if (newLogoKey is not null)
                    await container.GetBlobClient(newLogoKey).DeleteIfExistsAsync();
                return Conflict(new { message = "Email already registered." });
            }

            // delete the old logo file only after the save worked
            if ((newLogoKey is not null || removeLogo) && oldLogoKey is not null)
            {
                try
                {
                    await container.GetBlobClient(oldLogoKey).DeleteIfExistsAsync();
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Old logo delete failed for org {OrgId}: {Key}", id, oldLogoKey);
                }
            }

            return Ok(new
            {
                org.OrgId,
                org.Name,
                org.Email,
                org.Website,
                org.LogoStorageKey,
                logoUrl = LogoUrl(org.LogoStorageKey),
                org.Currency,
                org.Timezone
            });
        }

        // makes a read-only logo link that stops working after 24 hours
        private string? LogoUrl(string? key)
        {
            if (string.IsNullOrEmpty(key))
                return null;

            try
            {
                var blob = new BlobContainerClient(
                    _config["ImageStorage:ConnectionString"], _config["ImageStorage:Container"]).GetBlobClient(key);
                if (!blob.CanGenerateSasUri)
                    return null;
                return blob.GenerateSasUri(BlobSasPermissions.Read, DateTimeOffset.UtcNow.AddHours(24)).ToString();
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Logo link failed for key {Key}", key);
                return null;
            }
        }

        // makes a signed token that holds the org id and name
        private (string Token, DateTime ExpiresAt) CreateToken(long orgId, string orgName)
        {
            var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_config["Jwt:Key"]!));
            var minutes = int.TryParse(_config["Jwt:ExpiryMinutes"], out var m) ? m : 1440;
            var expiresAt = DateTime.UtcNow.AddMinutes(minutes);

            var jwt = new JwtSecurityToken(
                issuer: _config["Jwt:Issuer"],
                audience: _config["Jwt:Audience"],
                claims: new[]
                {
                    new Claim("org_id", orgId.ToString()),
                    new Claim("name", orgName),
                    new Claim("kind", "org")
                },
                expires: expiresAt,
                signingCredentials: new SigningCredentials(key, SecurityAlgorithms.HmacSha256));

            return (new JwtSecurityTokenHandler().WriteToken(jwt), expiresAt);
        }
    }

    public record SignupRequest(
        [Required, EmailAddress, MaxLength(150)] string Email,
        [Required, MinLength(8), MaxLength(100)] string Password,
        [Required, MaxLength(150)] string Name,
        [Url, MaxLength(255)] string? Website,
        IFormFile? Logo);

    public record UpdateOrganisationRequest(
        [MaxLength(150)] string? Name,
        [EmailAddress, MaxLength(150)] string? Email,
        [MinLength(8), MaxLength(100)] string? Password,
        [MaxLength(100)] string? CurrentPassword,
        [Url, MaxLength(255)] string? Website,
        bool? RemoveWebsite,
        IFormFile? Logo,
        bool? RemoveLogo,
        [MaxLength(50)] string? Timezone,
        [RegularExpression("^[A-Za-z]{3}$", ErrorMessage = "Currency must be 3 letters, like PKR.")] string? Currency);

    public record VerifyRequest(
        [Required, EmailAddress, MaxLength(255)] string Email,
        [Required, MaxLength(100)] string Password);
}
