using System.Security.Claims;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using SageantWebApi.Data;

namespace SageantWebApi.Controllers
{
    // Permission checks shared by the new controllers (orders, inventory, messages, agent runs).
    public static class Access
    {
        public static long OrgId(ClaimsPrincipal user) => long.Parse(user.FindFirstValue("org_id")!);

        // owner (org token) may do everything; a team member needs the code on their role
        public static async Task<bool> Can(ClaimsPrincipal user, AppDbContext db, string code)
        {
            if (user.FindFirstValue("kind") != "user")
                return true;
            if (!long.TryParse(user.FindFirstValue("user_id"), out var userId))
                return false;
            var orgId = OrgId(user);
            return await db.Users.AnyAsync(u =>
                u.OrgId == orgId && u.UserId == userId && u.IsActive &&
                u.Role.RolePermissions.Any(rp => rp.Permission.Code == code));
        }

        // who did it, for created_by style fields: "owner" or "user:3"
        public static string Actor(ClaimsPrincipal user) =>
            user.FindFirstValue("kind") == "user" ? $"user:{user.FindFirstValue("user_id")}" : "owner";
    }

    // Hides phone numbers and secrets before they are shown or logged.
    public static class Mask
    {
        // phone numbers are stored with a leading +, so plain ids like Shopify order ids stay readable
        private static readonly Regex PhoneRx = new(@"\+\d[\d\s-]{7,}\d", RegexOptions.Compiled);
        private static readonly Regex SecretRx = new(
            "\"(token|password|secret|apikey|api_key|authorization|access_token)\"\\s*:\\s*\"[^\"]*\"",
            RegexOptions.Compiled | RegexOptions.IgnoreCase);

        // +923000000101 -> +92•••••••101
        public static string? Phone(string? phone)
        {
            if (string.IsNullOrEmpty(phone) || phone.Length < 7)
                return phone;
            return phone[..3] + new string('•', phone.Length - 6) + phone[^3..];
        }

        // masks every phone number and secret value inside a JSON text
        public static string? Text(string? text)
        {
            if (string.IsNullOrEmpty(text))
                return text;
            var noSecrets = SecretRx.Replace(text, m => $"\"{m.Groups[1].Value}\":\"***\"");
            return PhoneRx.Replace(noSecrets, m => Phone(m.Value)!);
        }
    }
}
