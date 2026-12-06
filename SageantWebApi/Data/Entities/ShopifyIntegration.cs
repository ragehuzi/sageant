using System;
using System.Collections.Generic;

namespace SageantWebApi.Data.Entities;

public partial class ShopifyIntegration
{
    public long ShopifyIntegrationId { get; set; }

    public long OrgId { get; set; }

    public string ShopDomain { get; set; } = null!;

    public string ApiVersion { get; set; } = null!;

    public string ClientId { get; set; } = null!;

    public string ClientSecretEncrypted { get; set; } = null!;

    public string Status { get; set; } = null!;

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public virtual Organisation Org { get; set; } = null!;
}
