using System;
using System.Collections.Generic;

namespace SageantWebApi.Data.Entities;

public partial class Purchase
{
    public long PurchaseId { get; set; }

    public long OrgId { get; set; }

    public long SupplierId { get; set; }

    public string Status { get; set; } = null!;

    public string Currency { get; set; } = null!;

    public decimal TotalCost { get; set; }

    public DateOnly? ExpectedDate { get; set; }

    public DateTime? ReceivedAt { get; set; }

    public string? Note { get; set; }

    public long? CreatedBy { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public virtual ICollection<PurchaseItem> PurchaseItems { get; set; } = new List<PurchaseItem>();

    public virtual Supplier Supplier { get; set; } = null!;

    public virtual User? User { get; set; }
}
