using System;
using System.Collections.Generic;

namespace SageantWebApi.Data.Entities;

public partial class Order
{
    public long OrderId { get; set; }

    public long OrgId { get; set; }

    public long? CustomerId { get; set; }

    public long? ShopifyOrderId { get; set; }

    public string OrderStatus { get; set; } = null!;

    public string PaymentStatus { get; set; } = null!;

    public string? PaymentMethod { get; set; }

    public string Currency { get; set; } = null!;

    public decimal Subtotal { get; set; }

    public decimal ShippingTotal { get; set; }

    public decimal DiscountTotal { get; set; }

    public decimal TaxTotal { get; set; }

    public decimal Total { get; set; }

    public string? ShippingAddress { get; set; }

    public string? Note { get; set; }

    public DateTime? PlacedAt { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public virtual Customer? Customer { get; set; }

    public virtual ICollection<OrderItem> OrderItems { get; set; } = new List<OrderItem>();

    public virtual Organisation Org { get; set; } = null!;
}
