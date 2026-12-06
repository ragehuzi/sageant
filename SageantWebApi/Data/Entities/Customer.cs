using System;
using System.Collections.Generic;

namespace SageantWebApi.Data.Entities;

public partial class Customer
{
    public long CustomerId { get; set; }

    public long OrgId { get; set; }

    public string? FullName { get; set; }

    public string? Email { get; set; }

    public string? PhoneE164 { get; set; }

    public string? DefaultAddress { get; set; }

    public string? Notes { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public virtual ICollection<Order> Orders { get; set; } = new List<Order>();

    public virtual Organisation Org { get; set; } = null!;
}
