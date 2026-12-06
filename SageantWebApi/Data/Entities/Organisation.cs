using System;
using System.Collections.Generic;

namespace SageantWebApi.Data.Entities;

public partial class Organisation
{
    public long OrgId { get; set; }

    public string Name { get; set; } = null!;

    public string? Website { get; set; }

    public string? LogoStorageKey { get; set; }

    public string PasswordHash { get; set; } = null!;

    public string Timezone { get; set; } = null!;

    public string Currency { get; set; } = null!;

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public string Email { get; set; } = null!;

    public virtual ICollection<Category> Categories { get; set; } = new List<Category>();

    public virtual ICollection<Customer> Customers { get; set; } = new List<Customer>();

    public virtual ICollection<Notification> Notifications { get; set; } = new List<Notification>();

    public virtual ICollection<Order> Orders { get; set; } = new List<Order>();

    public virtual ICollection<Product> Products { get; set; } = new List<Product>();

    public virtual ICollection<Role> Roles { get; set; } = new List<Role>();

    public virtual ShopifyIntegration? ShopifyIntegration { get; set; }

    public virtual ICollection<Supplier> Suppliers { get; set; } = new List<Supplier>();

    public virtual ICollection<User> Users { get; set; } = new List<User>();
}
