using System;
using System.Collections.Generic;

namespace SageantWebApi.Data.Entities;

public partial class InventoryLevel
{
    public long OrgId { get; set; }

    public long VariantId { get; set; }

    public int OnHand { get; set; }

    public int Reserved { get; set; }

    public int? Available { get; set; }

    public DateTime UpdatedAt { get; set; }

    public decimal CostPrice { get; set; }

    public virtual ProductVariant ProductVariant { get; set; } = null!;
}
