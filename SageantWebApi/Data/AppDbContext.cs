using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore;
using SageantWebApi.Data.Entities;

namespace SageantWebApi.Data;

public partial class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options)
        : base(options)
    {
    }

    public virtual DbSet<Category> Categories { get; set; }

    public virtual DbSet<InventoryLevel> InventoryLevels { get; set; }

    public virtual DbSet<Organisation> Organisations { get; set; }

    public virtual DbSet<Permission> Permissions { get; set; }

    public virtual DbSet<Product> Products { get; set; }

    public virtual DbSet<ProductImage> ProductImages { get; set; }

    public virtual DbSet<ProductVariant> ProductVariants { get; set; }

    public virtual DbSet<Role> Roles { get; set; }

    public virtual DbSet<RolePermission> RolePermissions { get; set; }

    public virtual DbSet<User> Users { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasPostgresExtension("pgcrypto");

        modelBuilder.Entity<Category>(entity =>
        {
            entity.HasKey(e => e.CategoryId).HasName("categories_pkey");

            entity.ToTable("categories");

            entity.HasIndex(e => new { e.OrgId, e.CategoryId }, "categories_org_id_category_id_key").IsUnique();

            entity.HasIndex(e => new { e.OrgId, e.ParentCategoryId, e.CategoryName }, "categories_org_id_parent_category_id_category_name_key").IsUnique();

            entity.Property(e => e.CategoryId).HasColumnName("category_id");
            entity.Property(e => e.CategoryName)
                .HasMaxLength(100)
                .HasColumnName("category_name");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("now()")
                .HasColumnName("created_at");
            entity.Property(e => e.OrgId).HasColumnName("org_id");
            entity.Property(e => e.ParentCategoryId).HasColumnName("parent_category_id");

            entity.HasOne(d => d.Org).WithMany(p => p.Categories)
                .HasForeignKey(d => d.OrgId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("categories_org_id_fkey");

            entity.HasOne(d => d.CategoryNavigation).WithMany(p => p.InverseCategoryNavigation)
                .HasPrincipalKey(p => new { p.OrgId, p.CategoryId })
                .HasForeignKey(d => new { d.OrgId, d.ParentCategoryId })
                .HasConstraintName("categories_org_id_parent_category_id_fkey");
        });

        modelBuilder.Entity<InventoryLevel>(entity =>
        {
            entity.HasKey(e => new { e.OrgId, e.VariantId }).HasName("inventory_levels_pkey");

            entity.ToTable("inventory_levels");

            entity.Property(e => e.OrgId).HasColumnName("org_id");
            entity.Property(e => e.VariantId).HasColumnName("variant_id");
            entity.Property(e => e.Available)
                .HasComputedColumnSql("(on_hand - reserved)", true)
                .HasColumnName("available");
            entity.Property(e => e.OnHand).HasColumnName("on_hand");
            entity.Property(e => e.Reserved).HasColumnName("reserved");
            entity.Property(e => e.UpdatedAt)
                .HasDefaultValueSql("now()")
                .HasColumnName("updated_at");

            entity.HasOne(d => d.ProductVariant).WithOne(p => p.InventoryLevel)
                .HasPrincipalKey<ProductVariant>(p => new { p.OrgId, p.VariantId })
                .HasForeignKey<InventoryLevel>(d => new { d.OrgId, d.VariantId })
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("inventory_levels_org_id_variant_id_fkey");
        });

        modelBuilder.Entity<Organisation>(entity =>
        {
            entity.HasKey(e => e.OrgId).HasName("organisations_pkey");

            entity.ToTable("organisations");

            entity.Property(e => e.OrgId).HasColumnName("org_id");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("now()")
                .HasColumnName("created_at");
            entity.Property(e => e.Currency)
                .HasMaxLength(3)
                .HasDefaultValueSql("'PKR'::bpchar")
                .IsFixedLength()
                .HasColumnName("currency");
            entity.Property(e => e.Email)
                .HasMaxLength(150)
                .HasColumnName("email");
            entity.Property(e => e.LogoStorageKey)
                .HasMaxLength(800)
                .HasColumnName("logo_storage_key");
            entity.Property(e => e.Name)
                .HasMaxLength(150)
                .HasColumnName("name");
            entity.Property(e => e.PasswordHash).HasColumnName("password_hash");
            entity.Property(e => e.Timezone)
                .HasMaxLength(50)
                .HasDefaultValueSql("'Asia/Karachi'::character varying")
                .HasColumnName("timezone");
            entity.Property(e => e.UpdatedAt)
                .HasDefaultValueSql("now()")
                .HasColumnName("updated_at");
            entity.Property(e => e.Website)
                .HasMaxLength(255)
                .HasColumnName("website");
        });

        modelBuilder.Entity<Permission>(entity =>
        {
            entity.HasKey(e => e.PermissionId).HasName("permissions_pkey");

            entity.ToTable("permissions");

            entity.HasIndex(e => e.Code, "permissions_code_key").IsUnique();

            entity.Property(e => e.PermissionId).HasColumnName("permission_id");
            entity.Property(e => e.Code)
                .HasMaxLength(50)
                .HasColumnName("code");
            entity.Property(e => e.Description)
                .HasMaxLength(200)
                .HasColumnName("description");
        });

        modelBuilder.Entity<Product>(entity =>
        {
            entity.HasKey(e => e.ProductId).HasName("products_pkey");

            entity.ToTable("products");

            entity.HasIndex(e => new { e.OrgId, e.ProductId }, "products_org_id_product_id_key").IsUnique();

            entity.Property(e => e.ProductId).HasColumnName("product_id");
            entity.Property(e => e.CategoryId).HasColumnName("category_id");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("now()")
                .HasColumnName("created_at");
            entity.Property(e => e.Description).HasColumnName("description");
            entity.Property(e => e.OrgId).HasColumnName("org_id");
            entity.Property(e => e.Specifications)
                .HasDefaultValueSql("'{}'::jsonb")
                .HasColumnType("jsonb")
                .HasColumnName("specifications");
            entity.Property(e => e.Status)
                .HasMaxLength(20)
                .HasDefaultValueSql("'ACTIVE'::character varying")
                .HasColumnName("status");
            entity.Property(e => e.Title)
                .HasMaxLength(255)
                .HasColumnName("title");
            entity.Property(e => e.UpdatedAt)
                .HasDefaultValueSql("now()")
                .HasColumnName("updated_at");

            entity.HasOne(d => d.Org).WithMany(p => p.Products)
                .HasForeignKey(d => d.OrgId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("products_org_id_fkey");

            entity.HasOne(d => d.Category).WithMany(p => p.Products)
                .HasPrincipalKey(p => new { p.OrgId, p.CategoryId })
                .HasForeignKey(d => new { d.OrgId, d.CategoryId })
                .HasConstraintName("products_org_id_category_id_fkey");
        });

        modelBuilder.Entity<ProductImage>(entity =>
        {
            entity.HasKey(e => e.ImageId).HasName("product_images_pkey");

            entity.ToTable("product_images");

            entity.HasIndex(e => e.StorageKey, "product_images_storage_key_key").IsUnique();

            entity.Property(e => e.ImageId).HasColumnName("image_id");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("now()")
                .HasColumnName("created_at");
            entity.Property(e => e.IsPrimary).HasColumnName("is_primary");
            entity.Property(e => e.OrgId).HasColumnName("org_id");
            entity.Property(e => e.ProductId).HasColumnName("product_id");
            entity.Property(e => e.SortOrder).HasColumnName("sort_order");
            entity.Property(e => e.StorageKey)
                .HasMaxLength(500)
                .HasColumnName("storage_key");
            entity.Property(e => e.VariantId).HasColumnName("variant_id");

            entity.HasOne(d => d.Product).WithMany(p => p.ProductImages)
                .HasPrincipalKey(p => new { p.OrgId, p.ProductId })
                .HasForeignKey(d => new { d.OrgId, d.ProductId })
                .HasConstraintName("product_images_org_id_product_id_fkey");

            entity.HasOne(d => d.ProductVariant).WithMany(p => p.ProductImages)
                .HasPrincipalKey(p => new { p.OrgId, p.ProductId, p.VariantId })
                .HasForeignKey(d => new { d.OrgId, d.ProductId, d.VariantId })
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("product_images_org_id_product_id_variant_id_fkey");
        });

        modelBuilder.Entity<ProductVariant>(entity =>
        {
            entity.HasKey(e => e.VariantId).HasName("product_variants_pkey");

            entity.ToTable("product_variants");

            entity.HasIndex(e => new { e.OrgId, e.ProductId, e.VariantId }, "product_variants_org_id_product_id_variant_id_key").IsUnique();

            entity.HasIndex(e => new { e.OrgId, e.Sku }, "product_variants_org_id_sku_key").IsUnique();

            entity.HasIndex(e => new { e.OrgId, e.VariantId }, "product_variants_org_id_variant_id_key").IsUnique();

            entity.Property(e => e.VariantId).HasColumnName("variant_id");
            entity.Property(e => e.Attributes)
                .HasDefaultValueSql("'{}'::jsonb")
                .HasColumnType("jsonb")
                .HasColumnName("attributes");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("now()")
                .HasColumnName("created_at");
            entity.Property(e => e.OrgId).HasColumnName("org_id");
            entity.Property(e => e.Price)
                .HasPrecision(12, 2)
                .HasColumnName("price");
            entity.Property(e => e.ProductId).HasColumnName("product_id");
            entity.Property(e => e.Sku)
                .HasMaxLength(100)
                .HasColumnName("sku");
            entity.Property(e => e.Title)
                .HasMaxLength(255)
                .HasColumnName("title");
            entity.Property(e => e.UpdatedAt)
                .HasDefaultValueSql("now()")
                .HasColumnName("updated_at");

            entity.HasOne(d => d.Product).WithMany(p => p.ProductVariants)
                .HasPrincipalKey(p => new { p.OrgId, p.ProductId })
                .HasForeignKey(d => new { d.OrgId, d.ProductId })
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("product_variants_org_id_product_id_fkey");
        });

        modelBuilder.Entity<Role>(entity =>
        {
            entity.HasKey(e => e.RoleId).HasName("roles_pkey");

            entity.ToTable("roles");

            entity.HasIndex(e => new { e.OrgId, e.RoleId }, "roles_org_id_role_id_key").IsUnique();

            entity.HasIndex(e => new { e.OrgId, e.RoleName }, "roles_org_id_role_name_key").IsUnique();

            entity.Property(e => e.RoleId).HasColumnName("role_id");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("now()")
                .HasColumnName("created_at");
            entity.Property(e => e.IsSystem).HasColumnName("is_system");
            entity.Property(e => e.OrgId).HasColumnName("org_id");
            entity.Property(e => e.RoleName)
                .HasMaxLength(50)
                .HasColumnName("role_name");

            entity.HasOne(d => d.Org).WithMany(p => p.Roles)
                .HasForeignKey(d => d.OrgId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("roles_org_id_fkey");
        });

        modelBuilder.Entity<RolePermission>(entity =>
        {
            entity.HasKey(e => new { e.RoleId, e.PermissionId }).HasName("role_permissions_pkey");

            entity.ToTable("role_permissions");

            entity.Property(e => e.RoleId).HasColumnName("role_id");
            entity.Property(e => e.PermissionId).HasColumnName("permission_id");
            entity.Property(e => e.OrgId).HasColumnName("org_id");

            entity.HasOne(d => d.Permission).WithMany(p => p.RolePermissions)
                .HasForeignKey(d => d.PermissionId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("role_permissions_permission_id_fkey");

            entity.HasOne(d => d.Role).WithMany(p => p.RolePermissions)
                .HasPrincipalKey(p => new { p.OrgId, p.RoleId })
                .HasForeignKey(d => new { d.OrgId, d.RoleId })
                .HasConstraintName("role_permissions_org_id_role_id_fkey");
        });

        modelBuilder.Entity<User>(entity =>
        {
            entity.HasKey(e => e.UserId).HasName("users_pkey");

            entity.ToTable("users");

            entity.HasIndex(e => new { e.OrgId, e.UserId }, "users_org_id_user_id_key").IsUnique();

            entity.Property(e => e.UserId).HasColumnName("user_id");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("now()")
                .HasColumnName("created_at");
            entity.Property(e => e.Email)
                .HasMaxLength(150)
                .HasColumnName("email");
            entity.Property(e => e.FullName)
                .HasMaxLength(150)
                .HasColumnName("full_name");
            entity.Property(e => e.IsActive)
                .HasDefaultValue(true)
                .HasColumnName("is_active");
            entity.Property(e => e.LastLoginAt).HasColumnName("last_login_at");
            entity.Property(e => e.OrgId).HasColumnName("org_id");
            entity.Property(e => e.PasswordHash).HasColumnName("password_hash");
            entity.Property(e => e.Phone)
                .HasMaxLength(20)
                .HasColumnName("phone");
            entity.Property(e => e.ProfileImageStorageKey)
                .HasMaxLength(800)
                .HasColumnName("profile_image_storage_key");
            entity.Property(e => e.RoleId).HasColumnName("role_id");

            entity.HasOne(d => d.Org).WithMany(p => p.Users)
                .HasForeignKey(d => d.OrgId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("users_org_id_fkey");

            entity.HasOne(d => d.Role).WithMany(p => p.Users)
                .HasPrincipalKey(p => new { p.OrgId, p.RoleId })
                .HasForeignKey(d => new { d.OrgId, d.RoleId })
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("users_org_id_role_id_fkey");
        });

        OnModelCreatingPartial(modelBuilder);
    }

    partial void OnModelCreatingPartial(ModelBuilder modelBuilder);
}
