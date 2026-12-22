-- =====================================================================
-- Sageant schema: organisations, users, roles, permissions, role_permissions
-- Database: PostgreSQL 16 on Azure (database name: sageant)
-- Run on the `sageant` database. Check the Query Tool tab says sageant/...
--
-- Rules for this schema:
--   * Images are stored in Blob Storage. The database keeps only the path
--     (storage_key), never the file and never a full URL.
--   * Passwords are stored as hashes only (BCrypt, done in the API).
--   * Emails are unique ignoring upper/lower case (index on lower(email)).
--   * Roles belong to an organisation. Composite keys (org_id, id) stop a row
--     from pointing at another organisation's row.
--   * Permissions are a fixed list of codes the API checks (e.g. 'order.edit').
--     Roles and role_permissions are data and can change at runtime.
--   * EF Core models are generated from this database (scaffold), not written
--     by hand. The expression indexes on lower(email) are skipped by the
--     scaffold (it prints a warning), but the database still enforces them.
-- =====================================================================

-- Optional: only needed if you hash inside Postgres with crypt().
-- The API hashes with BCrypt in C#, so this line can be removed.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------
-- RESET (destructive). Leave commented out. Run only when you want to
-- wipe these tables and start again. Order matters (children first).
-- ---------------------------------------------------------------------
-- DROP TABLE IF EXISTS role_permissions;
-- DROP TABLE IF EXISTS users;
-- DROP TABLE IF EXISTS roles;
-- DROP TABLE IF EXISTS permissions;
-- DROP TABLE IF EXISTS organisations;

-- ---------------------------------------------------------------------
-- 1. organisations
-- ---------------------------------------------------------------------
CREATE TABLE organisations (
    org_id             BIGSERIAL PRIMARY KEY,
    name               VARCHAR(150) NOT NULL,              -- not unique, two shops can share a name
    email              VARCHAR(150) NOT NULL,              -- unique, used for login
    password_hash      TEXT         NOT NULL,
    website            VARCHAR(255),
    logo_storage_key   VARCHAR(800),                       -- path in Blob Storage
    timezone           VARCHAR(50)  NOT NULL DEFAULT 'Asia/Karachi',   -- IANA name
    currency           CHAR(3)      NOT NULL DEFAULT 'PKR',            -- ISO 4217
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ux_organisations_email ON organisations (lower(email));

-- ---------------------------------------------------------------------
-- 2. users (employees; each belongs to one organisation and has one role)
-- The link to roles is added at the end, because roles does not exist yet.
-- ---------------------------------------------------------------------
CREATE TABLE users (
    user_id                    BIGSERIAL PRIMARY KEY,
    org_id                     BIGINT       NOT NULL REFERENCES organisations(org_id),
    role_id                    BIGINT       NOT NULL,
    full_name                  VARCHAR(150) NOT NULL,
    email                      VARCHAR(150) NOT NULL,
    phone                      VARCHAR(20),
    password_hash              TEXT         NOT NULL,
    profile_image_storage_key  VARCHAR(800),               -- path in Blob Storage
    is_active                  BOOLEAN      NOT NULL DEFAULT TRUE,
    last_login_at              TIMESTAMPTZ,
    created_at                 TIMESTAMPTZ  NOT NULL DEFAULT now(),
    UNIQUE (org_id, user_id)       -- other tables point to users with (org_id, user_id)
);
CREATE UNIQUE INDEX ux_users_email ON users (lower(email));   -- login is global

-- ---------------------------------------------------------------------
-- 3. roles (each organisation defines its own)
-- ---------------------------------------------------------------------
CREATE TABLE roles (
    role_id     BIGSERIAL PRIMARY KEY,
    org_id      BIGINT       NOT NULL REFERENCES organisations(org_id),
    role_name   VARCHAR(50)  NOT NULL,
    is_system   BOOLEAN      NOT NULL DEFAULT FALSE,       -- protects the Owner role from edit/delete
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    UNIQUE (org_id, role_id),
    UNIQUE (org_id, role_name)
);

-- ---------------------------------------------------------------------
-- 4. permissions (fixed catalogue, seeded as endpoints are built)
-- ---------------------------------------------------------------------
CREATE TABLE permissions (
    permission_id  SMALLSERIAL PRIMARY KEY,
    code           VARCHAR(50)  NOT NULL UNIQUE,           -- e.g. 'order.edit'
    description    VARCHAR(200)
);

-- ---------------------------------------------------------------------
-- 5. role_permissions (which role has which permission)
-- ---------------------------------------------------------------------
CREATE TABLE role_permissions (
    org_id         BIGINT   NOT NULL,
    role_id        BIGINT   NOT NULL,
    permission_id  SMALLINT NOT NULL REFERENCES permissions(permission_id),
    PRIMARY KEY (role_id, permission_id),
    FOREIGN KEY (org_id, role_id) REFERENCES roles (org_id, role_id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------------
-- 6. link users to roles (same organisation enforced by the composite key)
-- ---------------------------------------------------------------------
ALTER TABLE users
    ADD FOREIGN KEY (org_id, role_id) REFERENCES roles (org_id, role_id);

-- ---------------------------------------------------------------------
-- Order to create data: organisation -> roles -> role_permissions -> first user.
-- Example permission codes to seed later (only when an endpoint checks them):
--   order.view, order.edit, order.delete, stock.edit, user.manage, role.manage
-- ---------------------------------------------------------------------

-- categories (tree per organisation)
CREATE TABLE categories (
    category_id         BIGSERIAL PRIMARY KEY,
    org_id              BIGINT       NOT NULL REFERENCES organisations(org_id),
    category_name       VARCHAR(100) NOT NULL,
    parent_category_id  BIGINT,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    UNIQUE (org_id, category_id),
    UNIQUE NULLS NOT DISTINCT (org_id, parent_category_id, category_name),
    CHECK (parent_category_id IS NULL OR parent_category_id <> category_id),
    FOREIGN KEY (org_id, parent_category_id) REFERENCES categories (org_id, category_id)
);

-- products
CREATE TABLE products (
    product_id      BIGSERIAL PRIMARY KEY,
    org_id          BIGINT       NOT NULL REFERENCES organisations(org_id),
    category_id     BIGINT,
    title           VARCHAR(255) NOT NULL,
    description     TEXT,
    status          VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE'
                    CHECK (status IN ('ACTIVE','DRAFT','ARCHIVED')),
    specifications  JSONB        NOT NULL DEFAULT '{}',
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    UNIQUE (org_id, product_id),
    FOREIGN KEY (org_id, category_id) REFERENCES categories (org_id, category_id)
);

-- product_variants
CREATE TABLE product_variants (
    variant_id           BIGSERIAL PRIMARY KEY,
    org_id               BIGINT        NOT NULL,
    product_id           BIGINT        NOT NULL,
    sku                  VARCHAR(100)  NOT NULL,
    title                VARCHAR(255),
    price                NUMERIC(12,2) NOT NULL CHECK (price >= 0),
    attributes           JSONB         NOT NULL DEFAULT '{}',
    created_at           TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at           TIMESTAMPTZ   NOT NULL DEFAULT now(),
    UNIQUE (org_id, variant_id),
    UNIQUE (org_id, product_id, variant_id),
    UNIQUE (org_id, sku),
    FOREIGN KEY (org_id, product_id) REFERENCES products (org_id, product_id)
);

CREATE TABLE product_images (
    image_id     BIGSERIAL PRIMARY KEY,
    org_id       BIGINT       NOT NULL,
    product_id   BIGINT       NOT NULL,
    variant_id   BIGINT,                         -- NULL = image of the product, set = image of that variant
    storage_key  VARCHAR(500) NOT NULL UNIQUE,   -- path in Blob Storage
    is_primary   BOOLEAN      NOT NULL DEFAULT FALSE,
    sort_order   INT          NOT NULL DEFAULT 0,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    FOREIGN KEY (org_id, product_id) REFERENCES products (org_id, product_id) ON DELETE CASCADE,
    -- the variant must belong to the same product and organisation
    FOREIGN KEY (org_id, product_id, variant_id)
        REFERENCES product_variants (org_id, product_id, variant_id) ON DELETE CASCADE
);

-- inventory_levels (available is calculated by the database)
CREATE TABLE inventory_levels (
    org_id      BIGINT      NOT NULL,
    variant_id  BIGINT      NOT NULL,
    on_hand     INT         NOT NULL DEFAULT 0 CHECK (on_hand >= 0),
    reserved    INT         NOT NULL DEFAULT 0 CHECK (reserved >= 0),
    available   INT         GENERATED ALWAYS AS (on_hand - reserved) STORED,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (org_id, variant_id),
    FOREIGN KEY (org_id, variant_id) REFERENCES product_variants (org_id, variant_id)
);

ALTER TABLE inventory_levels
    ADD COLUMN cost_price NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (cost_price >= 0);

CREATE TABLE customers (
    customer_id          BIGSERIAL PRIMARY KEY,
    org_id               BIGINT       NOT NULL REFERENCES organisations(org_id),
    full_name            VARCHAR(150),
    email                VARCHAR(150),
    phone_e164           VARCHAR(20),          -- e.g. +923001234567
    default_address      JSONB,
    notes                TEXT,
    created_at           TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at           TIMESTAMPTZ  NOT NULL DEFAULT now(),
    UNIQUE (org_id, customer_id)
);

-- one email per org (case-insensitive), NULL allowed many times
CREATE UNIQUE INDEX ux_customers_org_email ON customers (org_id, lower(email));

-- one phone per org, NULL allowed many times
CREATE UNIQUE INDEX ux_customers_org_phone ON customers (org_id, phone_e164);


CREATE TABLE orders (
    order_id            BIGSERIAL PRIMARY KEY,
    org_id              BIGINT        NOT NULL REFERENCES organisations(org_id),
    customer_id         BIGINT,                      -- nullable: guest orders
    shopify_order_id    BIGINT,                      -- Shopify's id, for sync and dedup
    order_status    VARCHAR(20)   NOT NULL DEFAULT 'PENDING'
                    CHECK (order_status IN ('PENDING','CONFIRMED','SHORTAGE',
                                            'CANCELLED','COMPLETED')),
    payment_status  VARCHAR(20)   NOT NULL DEFAULT 'UNPAID'
                    CHECK (payment_status IN ('UNPAID','PARTIAL','PAID','REFUNDED')),
    payment_method  VARCHAR(20)   CHECK (payment_method IN ('COD','CARD','BANK_TRANSFER','WALLET')),
    currency            CHAR(3)       NOT NULL DEFAULT 'PKR',
    subtotal            NUMERIC(12,2) NOT NULL DEFAULT 0,
    shipping_total      NUMERIC(12,2) NOT NULL DEFAULT 0,
    discount_total      NUMERIC(12,2) NOT NULL DEFAULT 0,
    tax_total           NUMERIC(12,2) NOT NULL DEFAULT 0,
    total               NUMERIC(12,2) NOT NULL DEFAULT 0,
    shipping_address    JSONB,
    note                TEXT,
    placed_at           TIMESTAMPTZ,                 -- when the customer ordered
    created_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),
    UNIQUE (org_id, order_id),
    FOREIGN KEY (org_id, customer_id) REFERENCES customers (org_id, customer_id)
);

-- one Shopify order per org (NULL allowed for orders not from Shopify)
CREATE UNIQUE INDEX ux_orders_org_shopify ON orders (org_id, shopify_order_id);

CREATE INDEX ix_orders_customer ON orders (org_id, customer_id);
CREATE INDEX ix_orders_status   ON orders (org_id, order_status);
CREATE INDEX ix_orders_placed   ON orders (org_id, placed_at DESC);

CREATE TABLE order_items (
    order_item_id          BIGSERIAL PRIMARY KEY,
    org_id                 BIGINT        NOT NULL,
    order_id               BIGINT        NOT NULL,
    variant_id             BIGINT,                      -- NULL if the Shopify item has no matching variant
    shopify_line_item_id   BIGINT,                      -- Shopify's line id, for sync and dedup
    sku                    VARCHAR(100),                -- copied at order time
    title                  VARCHAR(255)  NOT NULL,      -- copied at order time
    quantity               INT           NOT NULL CHECK (quantity > 0),
    unit_price             NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0),   -- copied at order time
    discount_total         NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (discount_total >= 0),
    line_total             NUMERIC(12,2) GENERATED ALWAYS AS (quantity * unit_price - discount_total) STORED,
    created_at             TIMESTAMPTZ   NOT NULL DEFAULT now(),
    UNIQUE (org_id, order_item_id),
    FOREIGN KEY (org_id, order_id)   REFERENCES orders (org_id, order_id) ON DELETE CASCADE,
    FOREIGN KEY (org_id, variant_id) REFERENCES product_variants (org_id, variant_id)
);

-- one Shopify line per org (NULL allowed for items not from Shopify)
CREATE UNIQUE INDEX ux_order_items_org_shopify ON order_items (org_id, shopify_line_item_id);

CREATE INDEX ix_order_items_order   ON order_items (org_id, order_id);
CREATE INDEX ix_order_items_variant ON order_items (org_id, variant_id);


CREATE TABLE suppliers (
    supplier_id   BIGSERIAL PRIMARY KEY,
    org_id        BIGINT       NOT NULL REFERENCES organisations(org_id),
    name          VARCHAR(150) NOT NULL,
    email         VARCHAR(150),
    phone         VARCHAR(20),
    address       TEXT,
    notes         TEXT,
    is_active     BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    UNIQUE (org_id, supplier_id),
    UNIQUE (org_id, name)
);

CREATE TABLE purchases (
    purchase_id      BIGSERIAL PRIMARY KEY,
    org_id           BIGINT        NOT NULL,
    supplier_id      BIGINT        NOT NULL,
    status           VARCHAR(20)   NOT NULL DEFAULT 'DRAFT'
                     CHECK (status IN ('DRAFT','ORDERED','PARTIAL','RECEIVED','CANCELLED')),
    currency         CHAR(3)       NOT NULL DEFAULT 'PKR',
    total_cost       NUMERIC(12,2) NOT NULL DEFAULT 0,
    expected_date    DATE,
    received_at      TIMESTAMPTZ,
    note             TEXT,
    created_by       BIGINT,
    created_at       TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ   NOT NULL DEFAULT now(),
    UNIQUE (org_id, purchase_id),
    FOREIGN KEY (org_id, supplier_id) REFERENCES suppliers (org_id, supplier_id),
    FOREIGN KEY (org_id, created_by)  REFERENCES users (org_id, user_id)
);
CREATE INDEX ix_purchases_supplier ON purchases (org_id, supplier_id);
CREATE INDEX ix_purchases_status   ON purchases (org_id, status);

CREATE TABLE purchase_items (
    purchase_item_id   BIGSERIAL PRIMARY KEY,
    org_id             BIGINT        NOT NULL,
    purchase_id        BIGINT        NOT NULL,
    variant_id         BIGINT        NOT NULL,
    quantity_ordered   INT           NOT NULL CHECK (quantity_ordered > 0),
    quantity_received  INT           NOT NULL DEFAULT 0 CHECK (quantity_received >= 0),
    unit_cost          NUMERIC(12,2) NOT NULL CHECK (unit_cost >= 0),
    line_cost          NUMERIC(12,2) GENERATED ALWAYS AS (quantity_ordered * unit_cost) STORED,
    created_at         TIMESTAMPTZ   NOT NULL DEFAULT now(),
    UNIQUE (org_id, purchase_id, variant_id),           -- one line per variant in a purchase
    CHECK (quantity_received <= quantity_ordered),
    FOREIGN KEY (org_id, purchase_id) REFERENCES purchases (org_id, purchase_id) ON DELETE CASCADE,
    FOREIGN KEY (org_id, variant_id)  REFERENCES product_variants (org_id, variant_id)
);


CREATE TABLE shopify_integrations (
    shopify_integration_id  BIGSERIAL PRIMARY KEY,
    org_id                  BIGINT       NOT NULL UNIQUE REFERENCES organisations(org_id),
    shop_domain             VARCHAR(255) NOT NULL UNIQUE,   -- my-store.myshopify.com
    api_version             VARCHAR(10)  NOT NULL DEFAULT '2026-10',
    client_id               VARCHAR(255) NOT NULL,
    client_secret_encrypted TEXT         NOT NULL,          -- encrypted by the API
    status                  VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE'
                            CHECK (status IN ('ACTIVE','DISABLED','ERROR')),
    created_at              TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE notifications (
    notification_id  BIGSERIAL PRIMARY KEY,
    org_id           BIGINT       NOT NULL REFERENCES organisations(org_id),
    title            VARCHAR(200) NOT NULL,   -- "Order #1042 has a shortage"
    link             VARCHAR(255),            -- "/orders/1042", opened on click
    is_read          BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX ix_notifications_org_time ON notifications (org_id, created_at DESC);

-- images (logos, user photos, product images) are stored here, not in Blob Storage.
-- logo_storage_key, profile_image_storage_key and product_images.storage_key hold file_id as text.
-- no org_id on purpose: a logo is uploaded at signup, before the organisation exists.
CREATE TABLE image_files (
    file_id       UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    content_type  VARCHAR(50)  NOT NULL,   -- image/png, image/jpeg or image/webp
    data          BYTEA        NOT NULL,   -- the image (2 MB max, checked by the API)
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);