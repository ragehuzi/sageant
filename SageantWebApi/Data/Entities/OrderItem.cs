using System;
using System.Collections.Generic;

namespace SageantWebApi.Data.Entities;

public partial class OrderItem
{
    public long OrderItemId { get; set; }

    public long OrgId { get; set; }

    public long OrderId { get; set; }

    public long? VariantId { get; set; }

    public long? ShopifyLineItemId { get; set; }

    public string? Sku { get; set; }

    public string Title { get; set; } = null!;

    public int Quantity { get; set; }

    public decimal UnitPrice { get; set; }

    public decimal DiscountTotal { get; set; }

    public decimal? LineTotal { get; set; }

    public DateTime CreatedAt { get; set; }

    public virtual Order Order { get; set; } = null!;

    public virtual ProductVariant? ProductVariant { get; set; }
}
