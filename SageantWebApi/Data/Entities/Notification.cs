using System;
using System.Collections.Generic;

namespace SageantWebApi.Data.Entities;

public partial class Notification
{
    public long NotificationId { get; set; }

    public long OrgId { get; set; }

    public string Title { get; set; } = null!;

    public string? Link { get; set; }

    public bool IsRead { get; set; }

    public DateTime CreatedAt { get; set; }

    public virtual Organisation Org { get; set; } = null!;
}
