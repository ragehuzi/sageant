using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using SageantWebApi.Data;
using SageantWebApi.Data.Entities;

namespace SageantWebApi.Integrations.Shopify
{
    // connect a Shopify store and read its orders; needs the org token
    [Authorize(Policy = "OrgOnly")]
    [Route("api/sageant/shopify")]
    [ApiController]
    public class ShopifyController : ControllerBase
    {
        private const string DefaultApiVersion = "2026-10";

        // only real Shopify store addresses, so the server never calls any other site
        private static readonly Regex DomainRule = new("^[a-z0-9][a-z0-9-]*\\.myshopify\\.com$");

        private readonly AppDbContext _db;
        private readonly ShopifyClient _shopify;

        public ShopifyController(AppDbContext db, ShopifyClient shopify)
        {
            _db = db;
            _shopify = shopify;
        }

        // org id from the token; our tokens always have it
        private long OrgId => long.Parse(User.FindFirstValue("org_id")!);

        // POST api/sageant/shopify/connect
        // body: { "shopDomain": "my-store.myshopify.com", "clientId": "...", "clientSecret": "..." }
        [HttpPost("connect")]
        public async Task<IActionResult> Connect([FromBody] ShopifyConnectRequest req)
        {
            var domain = req.ShopDomain.Trim().ToLowerInvariant();
            var clientId = req.ClientId.Trim();
            var secret = req.ClientSecret.Trim();

            if (!DomainRule.IsMatch(domain))
                return BadRequest(new { message = "The store address must look like my-store.myshopify.com." });
            if (clientId.Length == 0 || secret.Length == 0)
                return BadRequest(new { message = "Client ID and client secret cannot be empty." });

            if (await _db.ShopifyIntegrations.AnyAsync(s => s.ShopDomain == domain && s.OrgId != OrgId))
                return Conflict(new { message = "This store is already connected to another organisation." });

            // test the keys with Shopify; save only if they work
            try
            {
                await _shopify.TestCredentialsAsync(domain, clientId, secret);
            }
            catch (ShopifyException ex)
            {
                return ex.BadCredentials
                    ? BadRequest(new { message = ex.Message })
                    : StatusCode(StatusCodes.Status502BadGateway, new { message = ex.Message });
            }

            // one connection per org: replace the saved one, or add a new one
            var integration = await _db.ShopifyIntegrations.FirstOrDefaultAsync(s => s.OrgId == OrgId);
            if (integration is null)
            {
                integration = new ShopifyIntegration { OrgId = OrgId, ApiVersion = DefaultApiVersion };
                _db.ShopifyIntegrations.Add(integration);
            }
            integration.ShopDomain = domain;
            integration.ClientId = clientId;
            integration.ClientSecretEncrypted = secret; // TODO: encrypt (stored as plain text for now, like the old controller)
            integration.Status = "ACTIVE";
            integration.UpdatedAt = DateTime.UtcNow;

            if (!await TrySave())
                return Conflict(new { message = "This store is already connected to another organisation." });

            _shopify.Forget(OrgId);
            return Ok(new { connected = true, integration.ShopDomain, integration.Status });
        }

        // GET api/sageant/shopify/status
        [HttpGet("status")]
        public async Task<IActionResult> Status()
        {
            var integration = await _db.ShopifyIntegrations.AsNoTracking().FirstOrDefaultAsync(s => s.OrgId == OrgId);
            return Ok(new
            {
                connected = integration is not null,
                shopDomain = integration?.ShopDomain,
                status = integration?.Status
            });
        }

        // GET api/sageant/shopify/orders  (latest 20, straight from Shopify, nothing saved)
        [HttpGet("orders")]
        public async Task<IActionResult> Orders()
        {
            var integration = await _db.ShopifyIntegrations.FirstOrDefaultAsync(s => s.OrgId == OrgId);
            if (integration is null)
                return Conflict(new { message = "Shopify is not connected. Connect your store first." });
            if (integration.Status == "DISABLED")
                return Conflict(new { message = "The Shopify connection is disabled. Set it to Active to read orders." });

            try
            {
                var orders = await _shopify.GetRecentOrdersAsync(OrgId, integration.ShopDomain, integration.ApiVersion,
                    integration.ClientId, integration.ClientSecretEncrypted);

                // it works again, so clear an old error
                if (integration.Status == "ERROR")
                    await SetStatus(integration, "ACTIVE");

                return Ok(orders);
            }
            catch (ShopifyException ex)
            {
                // Shopify refused the saved keys: mark the connection as broken
                if (ex.BadCredentials && integration.Status != "ERROR")
                    await SetStatus(integration, "ERROR");

                return StatusCode(StatusCodes.Status502BadGateway, new { message = ex.Message });
            }
        }

        // DELETE api/sageant/shopify/disconnect
        [HttpDelete("disconnect")]
        public async Task<IActionResult> Disconnect()
        {
            var integration = await _db.ShopifyIntegrations.FirstOrDefaultAsync(s => s.OrgId == OrgId);
            if (integration is null)
                return NotFound(new { message = "Shopify is not connected." });

            _db.ShopifyIntegrations.Remove(integration);
            await _db.SaveChangesAsync();
            _shopify.Forget(OrgId);
            return NoContent();
        }

        private async Task SetStatus(ShopifyIntegration integration, string status)
        {
            integration.Status = status;
            integration.UpdatedAt = DateTime.UtcNow;
            await _db.SaveChangesAsync();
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

    public record ShopifyConnectRequest(
        [Required, MaxLength(255)] string ShopDomain,
        [Required, MaxLength(255)] string ClientId,
        [Required, MaxLength(255)] string ClientSecret);
}
