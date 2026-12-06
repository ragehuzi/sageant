using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using SageantWebApi.Data;
using SageantWebApi.Data.Entities;

namespace SageantWebApi.Controllers
{
    // customers of an org; any valid token for now (permissions come later)
    [Authorize]
    [Route("api/sageant/customers")]
    [ApiController]
    public class CustomersController : ControllerBase
    {
        // phone like +923001234567
        private static readonly Regex PhoneRule = new(@"^\+[1-9]\d{6,14}$");

        private readonly AppDbContext _db;

        public CustomersController(AppDbContext db)
        {
            _db = db;
        }

        // org id from the token; our tokens always have it
        private long OrgId => long.Parse(User.FindFirstValue("org_id")!);

        // GET api/sageant/customers?search=&page=1&pageSize=20
        // search matches name, email or phone (ignoring case)
        [HttpGet]
        public async Task<IActionResult> List([FromQuery] string? search, [FromQuery] int page = 1, [FromQuery] int pageSize = 20)
        {
            if (page < 1 || pageSize < 1 || pageSize > 50)
                return BadRequest(new { message = "page must be 1 or more and pageSize 1 to 50." });

            var query = _db.Customers.AsNoTracking().Where(c => c.OrgId == OrgId);

            if (!string.IsNullOrWhiteSpace(search))
            {
                var like = $"%{search.Trim()}%";
                query = query.Where(c => (c.FullName != null && EF.Functions.ILike(c.FullName, like))
                    || (c.Email != null && EF.Functions.ILike(c.Email, like))
                    || (c.PhoneE164 != null && EF.Functions.ILike(c.PhoneE164, like)));
            }

            var total = await query.CountAsync();
            var rows = await query
                .OrderByDescending(c => c.CustomerId)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            var ids = rows.Select(c => c.CustomerId).ToList();
            var counts = await _db.Orders.AsNoTracking()
                .Where(o => o.OrgId == OrgId && o.CustomerId != null && ids.Contains(o.CustomerId.Value))
                .GroupBy(o => o.CustomerId!.Value)
                .Select(g => new { Id = g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.Id, x => x.Count);

            return Ok(new
            {
                page,
                pageSize,
                totalCount = total,
                items = rows.Select(c => ToResponse(c, counts.GetValueOrDefault(c.CustomerId)))
            });
        }

        // GET api/sageant/customers/{id}
        [HttpGet("{id:long}")]
        public async Task<IActionResult> Get(long id)
        {
            var customer = await _db.Customers.AsNoTracking().FirstOrDefaultAsync(c => c.OrgId == OrgId && c.CustomerId == id);
            if (customer is null)
                return NotFound(new { message = "Customer not found." });

            return Ok(ToResponse(customer, await OrderCount(id)));
        }

        // POST api/sageant/customers
        // body: { "fullName": "Ali Khan", "email": "ali@mail.com", "phone": "+923001234567", "defaultAddress": { ... }, "notes": "..." }
        [HttpPost]
        public async Task<IActionResult> Create([FromBody] CreateCustomerRequest req)
        {
            var email = Clean(req.Email);
            var phone = Clean(req.Phone);

            if (phone is not null && !PhoneRule.IsMatch(phone))
                return BadRequest(new { message = "phone must be like +923001234567." });
            if (req.DefaultAddress is not null && req.DefaultAddress.Value.ValueKind != JsonValueKind.Object)
                return BadRequest(new { message = "defaultAddress must be a JSON object." });

            var duplicate = await DuplicateMessage(email, phone, null);
            if (duplicate is not null)
                return Conflict(new { message = duplicate });

            var customer = new Customer
            {
                OrgId = OrgId,
                FullName = Clean(req.FullName),
                Email = email,
                PhoneE164 = phone,
                DefaultAddress = req.DefaultAddress?.GetRawText(),
                Notes = Clean(req.Notes)
            };
            _db.Customers.Add(customer);

            if (!await TrySave())
                return Conflict(new { message = "This email or phone already exists in your organisation." });

            await NotificationsController.Add(_db, OrgId, $"Customer {Label(customer)} created", $"/customers/edit?id={customer.CustomerId}");

            return StatusCode(StatusCodes.Status201Created, ToResponse(customer, 0));
        }

        // PATCH api/sageant/customers/{id}
        // body: send only what changes; removeFullName, removeEmail, removePhone, removeDefaultAddress, removeNotes clear a field
        [HttpPatch("{id:long}")]
        public async Task<IActionResult> Update(long id, [FromBody] UpdateCustomerRequest req)
        {
            var customer = await _db.Customers.FirstOrDefaultAsync(c => c.OrgId == OrgId && c.CustomerId == id);
            if (customer is null)
                return NotFound(new { message = "Customer not found." });

            var rName = req.RemoveFullName == true;
            var rEmail = req.RemoveEmail == true;
            var rPhone = req.RemovePhone == true;
            var rAddress = req.RemoveDefaultAddress == true;
            var rNotes = req.RemoveNotes == true;

            if (req.FullName is null && req.Email is null && req.Phone is null && req.DefaultAddress is null && req.Notes is null
                && !rName && !rEmail && !rPhone && !rAddress && !rNotes)
                return BadRequest(new { message = "Nothing to update." });

            if ((req.FullName is not null && rName) || (req.Email is not null && rEmail) || (req.Phone is not null && rPhone)
                || (req.DefaultAddress is not null && rAddress) || (req.Notes is not null && rNotes))
                return BadRequest(new { message = "Send a value or its remove flag, not both." });

            var email = req.Email is null ? null : Clean(req.Email);
            var phone = req.Phone is null ? null : Clean(req.Phone);
            if (req.Email is not null && email is null)
                return BadRequest(new { message = "email cannot be empty. Use removeEmail to clear it." });
            if (req.Phone is not null && phone is null)
                return BadRequest(new { message = "phone cannot be empty. Use removePhone to clear it." });
            if (phone is not null && !PhoneRule.IsMatch(phone))
                return BadRequest(new { message = "phone must be like +923001234567." });
            if (req.DefaultAddress is not null && req.DefaultAddress.Value.ValueKind != JsonValueKind.Object)
                return BadRequest(new { message = "defaultAddress must be a JSON object." });

            var duplicate = await DuplicateMessage(email, phone, id);
            if (duplicate is not null)
                return Conflict(new { message = duplicate });

            if (rName) customer.FullName = null;
            else if (req.FullName is not null) customer.FullName = Clean(req.FullName);

            if (rEmail) customer.Email = null;
            else if (email is not null) customer.Email = email;

            if (rPhone) customer.PhoneE164 = null;
            else if (phone is not null) customer.PhoneE164 = phone;

            if (rAddress) customer.DefaultAddress = null;
            else if (req.DefaultAddress is not null) customer.DefaultAddress = req.DefaultAddress.Value.GetRawText();

            if (rNotes) customer.Notes = null;
            else if (req.Notes is not null) customer.Notes = Clean(req.Notes);

            customer.UpdatedAt = DateTime.UtcNow;

            if (!await TrySave())
                return Conflict(new { message = "This email or phone already exists in your organisation." });

            var changed = NotificationsController.Fields(
                ("fullName", req.FullName is not null || rName), ("email", req.Email is not null || rEmail),
                ("phone", req.Phone is not null || rPhone), ("defaultAddress", req.DefaultAddress is not null || rAddress),
                ("notes", req.Notes is not null || rNotes));
            await NotificationsController.Add(_db, OrgId, $"Customer {Label(customer)} updated: {changed}", $"/customers/edit?id={id}");

            return Ok(ToResponse(customer, await OrderCount(id)));
        }

        // DELETE api/sageant/customers/{id}
        // blocked while the customer has orders
        [HttpDelete("{id:long}")]
        public async Task<IActionResult> Delete(long id)
        {
            var customer = await _db.Customers.FirstOrDefaultAsync(c => c.OrgId == OrgId && c.CustomerId == id);
            if (customer is null)
                return NotFound(new { message = "Customer not found." });

            var orders = await OrderCount(id);
            if (orders > 0)
                return Conflict(new { message = $"This customer has {orders} order(s), so it cannot be deleted." });

            _db.Customers.Remove(customer);
            await _db.SaveChangesAsync();

            await NotificationsController.Add(_db, OrgId, $"Customer {Label(customer)} deleted");
            return NoContent();
        }

        // name, else email, else phone, else the id
        private static string Label(Customer c) => c.FullName ?? c.Email ?? c.PhoneE164 ?? $"#{c.CustomerId}";

        private Task<int> OrderCount(long customerId) =>
            _db.Orders.CountAsync(o => o.OrgId == OrgId && o.CustomerId == customerId);

        // trims; empty text becomes null
        private static string? Clean(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();

        // message when the email (any case) or phone is used by another customer of the org
        private async Task<string?> DuplicateMessage(string? email, string? phone, long? exceptId)
        {
            if (email is not null)
            {
                var lower = email.ToLower();
                if (await _db.Customers.AnyAsync(c => c.OrgId == OrgId && c.CustomerId != exceptId && c.Email != null && c.Email.ToLower() == lower))
                    return "This email already exists in your organisation.";
            }
            if (phone is not null
                && await _db.Customers.AnyAsync(c => c.OrgId == OrgId && c.CustomerId != exceptId && c.PhoneE164 == phone))
                return "This phone already exists in your organisation.";
            return null;
        }

        private static object ToResponse(Customer c, int orderCount) => new
        {
            c.CustomerId,
            c.FullName,
            c.Email,
            phone = c.PhoneE164,
            defaultAddress = c.DefaultAddress is null ? (JsonElement?)null : JsonSerializer.Deserialize<JsonElement>(c.DefaultAddress),
            c.Notes,
            orderCount,
            c.CreatedAt,
            c.UpdatedAt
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

    public record CreateCustomerRequest(
        [MaxLength(150)] string? FullName,
        [MaxLength(150), EmailAddress] string? Email,
        [MaxLength(20)] string? Phone,
        JsonElement? DefaultAddress,
        string? Notes);

    public record UpdateCustomerRequest(
        [MaxLength(150)] string? FullName,
        [MaxLength(150), EmailAddress] string? Email,
        [MaxLength(20)] string? Phone,
        JsonElement? DefaultAddress,
        string? Notes,
        bool? RemoveFullName,
        bool? RemoveEmail,
        bool? RemovePhone,
        bool? RemoveDefaultAddress,
        bool? RemoveNotes);
}
