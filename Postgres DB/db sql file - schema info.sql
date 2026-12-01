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
