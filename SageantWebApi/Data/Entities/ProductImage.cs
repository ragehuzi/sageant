using System;
using System.Collections.Generic;

namespace SageantWebApi.Data.Entities;

public partial class ProductImage
{
    public long ImageId { get; set; }

    public long OrgId { get; set; }

    public long ProductId { get; set; }

    public long? VariantId { get; set; }

    public string StorageKey { get; set; } = null!;

    public bool IsPrimary { get; set; }

    public int SortOrder { get; set; }

    public DateTime CreatedAt { get; set; }

    public virtual Product Product { get; set; } = null!;

    public virtual ProductVariant? ProductVariant { get; set; }
}
