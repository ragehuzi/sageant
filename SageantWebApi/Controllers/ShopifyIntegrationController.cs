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
    // the one Shopify connection of an org; needs the org token
    [Authorize(Policy = "OrgOnly")]
    [Route("api/sageant/shopify-integration")]
    [ApiController]
    public class ShopifyIntegrationController : ControllerBase
    {
        private static readonly string[] Statuses = { "ACTIVE", "DISABLED", "ERROR" };

        private readonly AppDbContext _db;

        public ShopifyIntegrationController(AppDbContext db)
        {
            _db = db;
        }

        // org id from the token; our tokens always have it
        private long OrgId => long.Parse(User.FindFirstValue("org_id")!);

        // GET api/sageant/shopify-integration
        [HttpGet]
        public async Task<IActionResult> Get()
        {
            var integration = await _db.ShopifyIntegrations.AsNoTracking().FirstOrDefaultAsync(s => s.OrgId == OrgId);
            if (integration is null)
                return NotFound(new { message = "No Shopify integration for this organisation." });

            // only GET sends the client id and secret back, so the caller can fetch orders
            return Ok(new
            {
                integrationId = integration.ShopifyIntegrationId,
                integration.ShopDomain,
                integration.ApiVersion,
                integration.ClientId,
                clientSecret = integration.ClientSecretEncrypted,
                integration.Status
            });
        }

        // POST api/sageant/shopify-integration
        // body: { "shopDomain": "my-store.myshopify.com", "clientId": "...", "clientSecret": "...", "apiVersion": "2026-10", "status": "ACTIVE" }
        [HttpPost]
        public async Task<IActionResult> Create([FromBody] CreateShopifyIntegrationRequest req)
        {
            var domain = req.ShopDomain.Trim().ToLowerInvariant();
            var clientId = req.ClientId.Trim();
            var secret = req.ClientSecret.Trim();
            if (domain.Length == 0 || clientId.Length == 0 || secret.Length == 0)
                return BadRequest(new { message = "shopDomain, clientId and clientSecret cannot be empty." });

            var status = req.Status?.Trim().ToUpperInvariant() ?? "ACTIVE";
            if (!Statuses.Contains(status))
                return BadRequest(new { message = "status must be ACTIVE, DISABLED or ERROR." });

            var apiVersion = string.IsNullOrWhiteSpace(req.ApiVersion) ? "2026-10" : req.ApiVersion.Trim();

            if (await _db.ShopifyIntegrations.AnyAsync(s => s.OrgId == OrgId))
                return Conflict(new { message = "This organisation already has a Shopify integration. Use PATCH to change it." });
            if (await _db.ShopifyIntegrations.AnyAsync(s => s.ShopDomain == domain))
                return Conflict(new { message = "This shop domain is already connected to another organisation." });

            var integration = new ShopifyIntegration
            {
                OrgId = OrgId,
                ShopDomain = domain,
                ApiVersion = apiVersion,
                ClientId = clientId,
                ClientSecretEncrypted = secret, // stored as plain text for now
                Status = status
            };
            _db.ShopifyIntegrations.Add(integration);

            if (!await TrySave())
                return Conflict(new { message = "This shop domain is already connected, or the organisation already has an integration." });

            await NotificationsController.Add(_db, OrgId, $"Shopify integration created for {integration.ShopDomain}", "/shopify");

            return StatusCode(StatusCodes.Status201Created, ToResponse(integration));
        }

        // PATCH api/sageant/shopify-integration
        // body: send only what changes: shopDomain, apiVersion, clientId, clientSecret, status
        [HttpPatch]
        public async Task<IActionResult> Update([FromBody] UpdateShopifyIntegrationRequest req)
        {
            var integration = await _db.ShopifyIntegrations.FirstOrDefaultAsync(s => s.OrgId == OrgId);
            if (integration is null)
                return NotFound(new { message = "No Shopify integration for this organisation." });

            if (req.ShopDomain is null && req.ApiVersion is null && req.ClientId is null && req.ClientSecret is null && req.Status is null)
                return BadRequest(new { message = "Nothing to update." });

            if (req.ShopDomain is not null)
            {
                var domain = req.ShopDomain.Trim().ToLowerInvariant();
                if (domain.Length == 0)
                    return BadRequest(new { message = "shopDomain cannot be empty." });
                if (await _db.ShopifyIntegrations.AnyAsync(s => s.ShopDomain == domain && s.ShopifyIntegrationId != integration.ShopifyIntegrationId))
                    return Conflict(new { message = "This shop domain is already connected to another organisation." });
                integration.ShopDomain = domain;
            }

            if (req.ApiVersion is not null)
            {
                var apiVersion = req.ApiVersion.Trim();
                if (apiVersion.Length == 0)
                    return BadRequest(new { message = "apiVersion cannot be empty." });
                integration.ApiVersion = apiVersion;
            }

            if (req.ClientId is not null)
            {
                var clientId = req.ClientId.Trim();
                if (clientId.Length == 0)
                    return BadRequest(new { message = "clientId cannot be empty." });
                integration.ClientId = clientId;
            }

            if (req.ClientSecret is not null)
            {
                var secret = req.ClientSecret.Trim();
                if (secret.Length == 0)
                    return BadRequest(new { message = "clientSecret cannot be empty." });
                integration.ClientSecretEncrypted = secret; // stored as plain text for now
            }

            if (req.Status is not null)
            {
                var status = req.Status.Trim().ToUpperInvariant();
                if (!Statuses.Contains(status))
                    return BadRequest(new { message = "status must be ACTIVE, DISABLED or ERROR." });
                integration.Status = status;
            }

            integration.UpdatedAt = DateTime.UtcNow;

            if (!await TrySave())
                return Conflict(new { message = "This shop domain is already connected to another organisation." });

            var changed = NotificationsController.Fields(
                ("shopDomain", req.ShopDomain is not null), ("apiVersion", req.ApiVersion is not null),
                ("clientId", req.ClientId is not null), ("clientSecret", req.ClientSecret is not null), ("status", req.Status is not null));
            await NotificationsController.Add(_db, OrgId, $"Shopify integration updated: {changed}", "/shopify");

            return Ok(ToResponse(integration));
        }

        // POST and PATCH do not send the client id and secret back
        private static object ToResponse(ShopifyIntegration s) => new
        {
            integrationId = s.ShopifyIntegrationId,
            s.ShopDomain,
            s.ApiVersion,
            s.Status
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

    public record CreateShopifyIntegrationRequest(
        [Required, MaxLength(255)] string ShopDomain,
        [Required, MaxLength(255)] string ClientId,
        [Required] string ClientSecret,
        [MaxLength(10)] string? ApiVersion,
        [MaxLength(20)] string? Status);

    public record UpdateShopifyIntegrationRequest(
        [MaxLength(255)] string? ShopDomain,
        [MaxLength(10)] string? ApiVersion,
        [MaxLength(255)] string? ClientId,
        string? ClientSecret,
        [MaxLength(20)] string? Status);
}
