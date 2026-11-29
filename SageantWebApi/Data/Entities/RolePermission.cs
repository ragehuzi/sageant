using System;
using System.Collections.Generic;

namespace SageantWebApi.Data.Entities;

public partial class RolePermission
{
    public long OrgId { get; set; }

    public long RoleId { get; set; }

    public short PermissionId { get; set; }

    public virtual Permission Permission { get; set; } = null!;

    public virtual Role Role { get; set; } = null!;
}
