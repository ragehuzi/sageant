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

    public virtual DbSet<Customer> Customers { get; set; }

    public virtual DbSet<InventoryLevel> InventoryLevels { get; set; }

    public virtual DbSet<Notification> Notifications { get; set; }

    public virtual DbSet<Order> Orders { get; set; }

    public virtual DbSet<OrderItem> OrderItems { get; set; }

    public virtual DbSet<Organisation> Organisations { get; set; }

    public virtual DbSet<Permission> Permissions { get; set; }

    public virtual DbSet<Product> Products { get; set; }

    public virtual DbSet<ProductImage> ProductImages { get; set; }

    public virtual DbSet<ProductVariant> ProductVariants { get; set; }

    public virtual DbSet<Purchase> Purchases { get; set; }

    public virtual DbSet<PurchaseItem> PurchaseItems { get; set; }

    public virtual DbSet<Role> Roles { get; set; }

    public virtual DbSet<RolePermission> RolePermissions { get; set; }

    public virtual DbSet<ShopifyIntegration> ShopifyIntegrations { get; set; }

    public virtual DbSet<Supplier> Suppliers { get; set; }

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

        modelBuilder.Entity<Customer>(entity =>
        {
            entity.HasKey(e => e.CustomerId).HasName("customers_pkey");

            entity.ToTable("customers");

            entity.HasIndex(e => new { e.OrgId, e.CustomerId }, "customers_org_id_customer_id_key").IsUnique();

            entity.HasIndex(e => new { e.OrgId, e.PhoneE164 }, "ux_customers_org_phone").IsUnique();

            entity.Property(e => e.CustomerId).HasColumnName("customer_id");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("now()")
                .HasColumnName("created_at");
            entity.Property(e => e.DefaultAddress)
                .HasColumnType("jsonb")
                .HasColumnName("default_address");
            entity.Property(e => e.Email)
                .HasMaxLength(150)
                .HasColumnName("email");
            entity.Property(e => e.FullName)
                .HasMaxLength(150)
                .HasColumnName("full_name");
            entity.Property(e => e.Notes).HasColumnName("notes");
            entity.Property(e => e.OrgId).HasColumnName("org_id");
            entity.Property(e => e.PhoneE164)
                .HasMaxLength(20)
                .HasColumnName("phone_e164");
            entity.Property(e => e.UpdatedAt)
                .HasDefaultValueSql("now()")
                .HasColumnName("updated_at");

            entity.HasOne(d => d.Org).WithMany(p => p.Customers)
                .HasForeignKey(d => d.OrgId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("customers_org_id_fkey");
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
            entity.Property(e => e.CostPrice)
                .HasPrecision(12, 2)
                .HasColumnName("cost_price");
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

        modelBuilder.Entity<Notification>(entity =>
        {
            entity.HasKey(e => e.NotificationId).HasName("notifications_pkey");

            entity.ToTable("notifications");

            entity.HasIndex(e => new { e.OrgId, e.CreatedAt }, "ix_notifications_org_time").IsDescending(false, true);

            entity.Property(e => e.NotificationId).HasColumnName("notification_id");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("now()")
                .HasColumnName("created_at");
            entity.Property(e => e.IsRead).HasColumnName("is_read");
            entity.Property(e => e.Link)
                .HasMaxLength(255)
                .HasColumnName("link");
            entity.Property(e => e.OrgId).HasColumnName("org_id");
            entity.Property(e => e.Title)
                .HasMaxLength(200)
                .HasColumnName("title");

            entity.HasOne(d => d.Org).WithMany(p => p.Notifications)
                .HasForeignKey(d => d.OrgId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("notifications_org_id_fkey");
        });

        modelBuilder.Entity<Order>(entity =>
        {
            entity.HasKey(e => e.OrderId).HasName("orders_pkey");

            entity.ToTable("orders");

            entity.HasIndex(e => new { e.OrgId, e.CustomerId }, "ix_orders_customer");

            entity.HasIndex(e => new { e.OrgId, e.PlacedAt }, "ix_orders_placed").IsDescending(false, true);

            entity.HasIndex(e => new { e.OrgId, e.OrderStatus }, "ix_orders_status");

            entity.HasIndex(e => new { e.OrgId, e.OrderId }, "orders_org_id_order_id_key").IsUnique();

            entity.HasIndex(e => new { e.OrgId, e.ShopifyOrderId }, "ux_orders_org_shopify").IsUnique();

            entity.Property(e => e.OrderId).HasColumnName("order_id");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("now()")
                .HasColumnName("created_at");
            entity.Property(e => e.Currency)
                .HasMaxLength(3)
                .HasDefaultValueSql("'PKR'::bpchar")
                .IsFixedLength()
                .HasColumnName("currency");
            entity.Property(e => e.CustomerId).HasColumnName("customer_id");
            entity.Property(e => e.DiscountTotal)
                .HasPrecision(12, 2)
                .HasColumnName("discount_total");
            entity.Property(e => e.Note).HasColumnName("note");
            entity.Property(e => e.OrderStatus)
                .HasMaxLength(20)
                .HasDefaultValueSql("'PENDING'::character varying")
                .HasColumnName("order_status");
            entity.Property(e => e.OrgId).HasColumnName("org_id");
            entity.Property(e => e.PaymentMethod)
                .HasMaxLength(20)
                .HasColumnName("payment_method");
            entity.Property(e => e.PaymentStatus)
                .HasMaxLength(20)
                .HasDefaultValueSql("'UNPAID'::character varying")
                .HasColumnName("payment_status");
            entity.Property(e => e.PlacedAt).HasColumnName("placed_at");
            entity.Property(e => e.ShippingAddress)
                .HasColumnType("jsonb")
                .HasColumnName("shipping_address");
            entity.Property(e => e.ShippingTotal)
                .HasPrecision(12, 2)
                .HasColumnName("shipping_total");
            entity.Property(e => e.ShopifyOrderId).HasColumnName("shopify_order_id");
            entity.Property(e => e.Subtotal)
                .HasPrecision(12, 2)
                .HasColumnName("subtotal");
            entity.Property(e => e.TaxTotal)
                .HasPrecision(12, 2)
                .HasColumnName("tax_total");
            entity.Property(e => e.Total)
                .HasPrecision(12, 2)
                .HasColumnName("total");
            entity.Property(e => e.UpdatedAt)
                .HasDefaultValueSql("now()")
                .HasColumnName("updated_at");

            entity.HasOne(d => d.Org).WithMany(p => p.Orders)
                .HasForeignKey(d => d.OrgId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("orders_org_id_fkey");

            entity.HasOne(d => d.Customer).WithMany(p => p.Orders)
                .HasPrincipalKey(p => new { p.OrgId, p.CustomerId })
                .HasForeignKey(d => new { d.OrgId, d.CustomerId })
                .HasConstraintName("orders_org_id_customer_id_fkey");
        });

        modelBuilder.Entity<OrderItem>(entity =>
        {
            entity.HasKey(e => e.OrderItemId).HasName("order_items_pkey");

            entity.ToTable("order_items");

            entity.HasIndex(e => new { e.OrgId, e.OrderId }, "ix_order_items_order");

            entity.HasIndex(e => new { e.OrgId, e.VariantId }, "ix_order_items_variant");

            entity.HasIndex(e => new { e.OrgId, e.OrderItemId }, "order_items_org_id_order_item_id_key").IsUnique();

            entity.HasIndex(e => new { e.OrgId, e.ShopifyLineItemId }, "ux_order_items_org_shopify").IsUnique();

            entity.Property(e => e.OrderItemId).HasColumnName("order_item_id");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("now()")
                .HasColumnName("created_at");
            entity.Property(e => e.DiscountTotal)
                .HasPrecision(12, 2)
                .HasColumnName("discount_total");
            entity.Property(e => e.LineTotal)
                .HasPrecision(12, 2)
                .HasComputedColumnSql("(((quantity)::numeric * unit_price) - discount_total)", true)
                .HasColumnName("line_total");
            entity.Property(e => e.OrderId).HasColumnName("order_id");
            entity.Property(e => e.OrgId).HasColumnName("org_id");
            entity.Property(e => e.Quantity).HasColumnName("quantity");
            entity.Property(e => e.ShopifyLineItemId).HasColumnName("shopify_line_item_id");
            entity.Property(e => e.Sku)
                .HasMaxLength(100)
                .HasColumnName("sku");
            entity.Property(e => e.Title)
                .HasMaxLength(255)
                .HasColumnName("title");
            entity.Property(e => e.UnitPrice)
                .HasPrecision(12, 2)
                .HasColumnName("unit_price");
            entity.Property(e => e.VariantId).HasColumnName("variant_id");

            entity.HasOne(d => d.Order).WithMany(p => p.OrderItems)
                .HasPrincipalKey(p => new { p.OrgId, p.OrderId })
                .HasForeignKey(d => new { d.OrgId, d.OrderId })
                .HasConstraintName("order_items_org_id_order_id_fkey");

            entity.HasOne(d => d.ProductVariant).WithMany(p => p.OrderItems)
                .HasPrincipalKey(p => new { p.OrgId, p.VariantId })
                .HasForeignKey(d => new { d.OrgId, d.VariantId })
                .HasConstraintName("order_items_org_id_variant_id_fkey");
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

        modelBuilder.Entity<Purchase>(entity =>
        {
            entity.HasKey(e => e.PurchaseId).HasName("purchases_pkey");

            entity.ToTable("purchases");

            entity.HasIndex(e => new { e.OrgId, e.Status }, "ix_purchases_status");

            entity.HasIndex(e => new { e.OrgId, e.SupplierId }, "ix_purchases_supplier");

            entity.HasIndex(e => new { e.OrgId, e.PurchaseId }, "purchases_org_id_purchase_id_key").IsUnique();

            entity.Property(e => e.PurchaseId).HasColumnName("purchase_id");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("now()")
                .HasColumnName("created_at");
            entity.Property(e => e.CreatedBy).HasColumnName("created_by");
            entity.Property(e => e.Currency)
                .HasMaxLength(3)
                .HasDefaultValueSql("'PKR'::bpchar")
                .IsFixedLength()
                .HasColumnName("currency");
            entity.Property(e => e.ExpectedDate).HasColumnName("expected_date");
            entity.Property(e => e.Note).HasColumnName("note");
            entity.Property(e => e.OrgId).HasColumnName("org_id");
            entity.Property(e => e.ReceivedAt).HasColumnName("received_at");
            entity.Property(e => e.Status)
                .HasMaxLength(20)
                .HasDefaultValueSql("'DRAFT'::character varying")
                .HasColumnName("status");
            entity.Property(e => e.SupplierId).HasColumnName("supplier_id");
            entity.Property(e => e.TotalCost)
                .HasPrecision(12, 2)
                .HasColumnName("total_cost");
            entity.Property(e => e.UpdatedAt)
                .HasDefaultValueSql("now()")
                .HasColumnName("updated_at");

            entity.HasOne(d => d.User).WithMany(p => p.Purchases)
                .HasPrincipalKey(p => new { p.OrgId, p.UserId })
                .HasForeignKey(d => new { d.OrgId, d.CreatedBy })
                .HasConstraintName("purchases_org_id_created_by_fkey");

            entity.HasOne(d => d.Supplier).WithMany(p => p.Purchases)
                .HasPrincipalKey(p => new { p.OrgId, p.SupplierId })
                .HasForeignKey(d => new { d.OrgId, d.SupplierId })
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("purchases_org_id_supplier_id_fkey");
        });

        modelBuilder.Entity<PurchaseItem>(entity =>
        {
            entity.HasKey(e => e.PurchaseItemId).HasName("purchase_items_pkey");

            entity.ToTable("purchase_items");

            entity.HasIndex(e => new { e.OrgId, e.PurchaseId, e.VariantId }, "purchase_items_org_id_purchase_id_variant_id_key").IsUnique();

            entity.Property(e => e.PurchaseItemId).HasColumnName("purchase_item_id");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("now()")
                .HasColumnName("created_at");
            entity.Property(e => e.LineCost)
                .HasPrecision(12, 2)
                .HasComputedColumnSql("((quantity_ordered)::numeric * unit_cost)", true)
                .HasColumnName("line_cost");
            entity.Property(e => e.OrgId).HasColumnName("org_id");
            entity.Property(e => e.PurchaseId).HasColumnName("purchase_id");
            entity.Property(e => e.QuantityOrdered).HasColumnName("quantity_ordered");
            entity.Property(e => e.QuantityReceived).HasColumnName("quantity_received");
            entity.Property(e => e.UnitCost)
                .HasPrecision(12, 2)
                .HasColumnName("unit_cost");
            entity.Property(e => e.VariantId).HasColumnName("variant_id");

            entity.HasOne(d => d.Purchase).WithMany(p => p.PurchaseItems)
                .HasPrincipalKey(p => new { p.OrgId, p.PurchaseId })
                .HasForeignKey(d => new { d.OrgId, d.PurchaseId })
                .HasConstraintName("purchase_items_org_id_purchase_id_fkey");

            entity.HasOne(d => d.ProductVariant).WithMany(p => p.PurchaseItems)
                .HasPrincipalKey(p => new { p.OrgId, p.VariantId })
                .HasForeignKey(d => new { d.OrgId, d.VariantId })
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("purchase_items_org_id_variant_id_fkey");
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

        modelBuilder.Entity<ShopifyIntegration>(entity =>
        {
            entity.HasKey(e => e.ShopifyIntegrationId).HasName("shopify_integrations_pkey");

            entity.ToTable("shopify_integrations");

            entity.HasIndex(e => e.OrgId, "shopify_integrations_org_id_key").IsUnique();

            entity.HasIndex(e => e.ShopDomain, "shopify_integrations_shop_domain_key").IsUnique();

            entity.Property(e => e.ShopifyIntegrationId).HasColumnName("shopify_integration_id");
            entity.Property(e => e.ApiVersion)
                .HasMaxLength(10)
                .HasDefaultValueSql("'2026-10'::character varying")
                .HasColumnName("api_version");
            entity.Property(e => e.ClientId)
                .HasMaxLength(255)
                .HasColumnName("client_id");
            entity.Property(e => e.ClientSecretEncrypted).HasColumnName("client_secret_encrypted");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("now()")
                .HasColumnName("created_at");
            entity.Property(e => e.OrgId).HasColumnName("org_id");
            entity.Property(e => e.ShopDomain)
                .HasMaxLength(255)
                .HasColumnName("shop_domain");
            entity.Property(e => e.Status)
                .HasMaxLength(20)
                .HasDefaultValueSql("'ACTIVE'::character varying")
                .HasColumnName("status");
            entity.Property(e => e.UpdatedAt)
                .HasDefaultValueSql("now()")
                .HasColumnName("updated_at");

            entity.HasOne(d => d.Org).WithOne(p => p.ShopifyIntegration)
                .HasForeignKey<ShopifyIntegration>(d => d.OrgId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("shopify_integrations_org_id_fkey");
        });

        modelBuilder.Entity<Supplier>(entity =>
        {
            entity.HasKey(e => e.SupplierId).HasName("suppliers_pkey");

            entity.ToTable("suppliers");

            entity.HasIndex(e => new { e.OrgId, e.Name }, "suppliers_org_id_name_key").IsUnique();

            entity.HasIndex(e => new { e.OrgId, e.SupplierId }, "suppliers_org_id_supplier_id_key").IsUnique();

            entity.Property(e => e.SupplierId).HasColumnName("supplier_id");
            entity.Property(e => e.Address).HasColumnName("address");
            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("now()")
                .HasColumnName("created_at");
            entity.Property(e => e.Email)
                .HasMaxLength(150)
                .HasColumnName("email");
            entity.Property(e => e.IsActive)
                .HasDefaultValue(true)
                .HasColumnName("is_active");
            entity.Property(e => e.Name)
                .HasMaxLength(150)
                .HasColumnName("name");
            entity.Property(e => e.Notes).HasColumnName("notes");
            entity.Property(e => e.OrgId).HasColumnName("org_id");
            entity.Property(e => e.Phone)
                .HasMaxLength(20)
                .HasColumnName("phone");
            entity.Property(e => e.UpdatedAt)
                .HasDefaultValueSql("now()")
                .HasColumnName("updated_at");

            entity.HasOne(d => d.Org).WithMany(p => p.Suppliers)
                .HasForeignKey(d => d.OrgId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("suppliers_org_id_fkey");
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
