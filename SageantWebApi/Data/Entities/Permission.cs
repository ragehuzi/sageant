using System;
using System.Collections.Generic;

namespace SageantWebApi.Data.Entities;

public partial class Permission
{
    public short PermissionId { get; set; }

    public string Code { get; set; } = null!;

    public string? Description { get; set; }

    public virtual ICollection<RolePermission> RolePermissions { get; set; } = new List<RolePermission>();
}
