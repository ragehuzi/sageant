using System;
using System.Collections.Generic;

namespace SageantWebApi.Data.Entities;

public partial class Category
{
    public long CategoryId { get; set; }

    public long OrgId { get; set; }

    public string CategoryName { get; set; } = null!;

    public long? ParentCategoryId { get; set; }

    public DateTime CreatedAt { get; set; }

    public virtual Category? CategoryNavigation { get; set; }

    public virtual ICollection<Category> InverseCategoryNavigation { get; set; } = new List<Category>();

    public virtual Organisation Org { get; set; } = null!;

    public virtual ICollection<Product> Products { get; set; } = new List<Product>();
}
