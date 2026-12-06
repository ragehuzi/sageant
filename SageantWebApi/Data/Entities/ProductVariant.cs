using System;
using System.Collections.Generic;

namespace SageantWebApi.Data.Entities;

public partial class ProductVariant
{
    public long VariantId { get; set; }

    public long OrgId { get; set; }

    public long ProductId { get; set; }

    public string Sku { get; set; } = null!;

    public string? Title { get; set; }

    public decimal Price { get; set; }

    public string Attributes { get; set; } = null!;

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public virtual InventoryLevel? InventoryLevel { get; set; }

    public virtual ICollection<OrderItem> OrderItems { get; set; } = new List<OrderItem>();

    public virtual Product Product { get; set; } = null!;

    public virtual ICollection<ProductImage> ProductImages { get; set; } = new List<ProductImage>();

    public virtual ICollection<PurchaseItem> PurchaseItems { get; set; } = new List<PurchaseItem>();
}
