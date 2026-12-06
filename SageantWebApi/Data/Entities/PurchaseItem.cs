using System;
using System.Collections.Generic;

namespace SageantWebApi.Data.Entities;

public partial class PurchaseItem
{
    public long PurchaseItemId { get; set; }

    public long OrgId { get; set; }

    public long PurchaseId { get; set; }

    public long VariantId { get; set; }

    public int QuantityOrdered { get; set; }

    public int QuantityReceived { get; set; }

    public decimal UnitCost { get; set; }

    public decimal? LineCost { get; set; }

    public DateTime CreatedAt { get; set; }

    public virtual ProductVariant ProductVariant { get; set; } = null!;

    public virtual Purchase Purchase { get; set; } = null!;
}
