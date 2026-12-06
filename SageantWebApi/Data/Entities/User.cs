using System;
using System.Collections.Generic;

namespace SageantWebApi.Data.Entities;

public partial class User
{
    public long UserId { get; set; }

    public long OrgId { get; set; }

    public long RoleId { get; set; }

    public string FullName { get; set; } = null!;

    public string Email { get; set; } = null!;

    public string? Phone { get; set; }

    public string PasswordHash { get; set; } = null!;

    public string? ProfileImageStorageKey { get; set; }

    public bool IsActive { get; set; }

    public DateTime? LastLoginAt { get; set; }

    public DateTime CreatedAt { get; set; }

    public virtual Organisation Org { get; set; } = null!;

    public virtual ICollection<Purchase> Purchases { get; set; } = new List<Purchase>();

    public virtual Role Role { get; set; } = null!;
}
