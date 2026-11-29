using System;
using System.Collections.Generic;

namespace SageantWebApi.Data.Entities;

public partial class Role
{
    public long RoleId { get; set; }

    public long OrgId { get; set; }

    public string RoleName { get; set; } = null!;

    public bool IsSystem { get; set; }

    public DateTime CreatedAt { get; set; }

    public virtual Organisation Org { get; set; } = null!;

    public virtual ICollection<RolePermission> RolePermissions { get; set; } = new List<RolePermission>();

    public virtual ICollection<User> Users { get; set; } = new List<User>();
}
