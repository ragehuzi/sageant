-- =====================================================================
-- Sageant schema part 2: customers, products, stock, orders, messages, agent runs
-- Database: PostgreSQL 16 on Azure (database name: sageant)
--
-- HOW TO RUN
--   * Run AFTER "db sql file - schema info.sql" (organisations, users, roles, permissions).
--   * Connect as the database owner `huzaifa` (the same login the API uses), so
--     huzaifa owns these tables. Check the Query Tool tab says sageant/huzaifa@...
--   * Run the whole file once (F5). It is all-or-nothing: if any line fails,
--     nothing is created. Running it a second time fails ("already exists").
--   * Then run "orders inventory messages agents - demo data.sql" (optional),
--     then re-run the EF scaffold command.
--
-- What this adds (for the Order, Inventory and Notification agents + dashboard):
--   customers, products, inventory_levels, inventory_movements,
--   orders, order_items, messages, agent_runs, agent_steps
--   + permission rows for the menus: orders, inventory, messages, agent_runs
--
-- Rules (same as the first schema file):
--   * Every tenant table has org_id. Composite keys (org_id, id) stop a row
--     from pointing at another organisation's row.
--   * Stock maths and status changes are done in the API (plain code), not here.
--   * Phone numbers and secrets are masked by the API before they are logged
--     in agent_steps. Real API keys are never stored in the database.
--   * EF Core models come from this database (scaffold), never written by hand.
-- =====================================================================

-- ---------------------------------------------------------------------
-- RESET (destructive). Leave commented out. Run only when you want to
-- wipe these tables and start again. Order matters (children first).
-- ---------------------------------------------------------------------
-- DROP TABLE IF EXISTS agent_steps;
-- DROP TABLE IF EXISTS agent_runs;
-- DROP TABLE IF EXISTS messages;
-- DROP TABLE IF EXISTS inventory_movements;
-- DROP TABLE IF EXISTS order_items;
-- DROP TABLE IF EXISTS orders;
-- DROP TABLE IF EXISTS inventory_levels;
-- DROP TABLE IF EXISTS products;
-- DROP TABLE IF EXISTS customers;

-- ---------------------------------------------------------------------
-- 1. customers (only what orders and messages need; the CRM agent adds more later)
-- ---------------------------------------------------------------------
CREATE TABLE customers (
    customer_id          BIGSERIAL PRIMARY KEY,
    org_id               BIGINT       NOT NULL REFERENCES organisations(org_id),
    full_name            VARCHAR(150) NOT NULL,
    email                VARCHAR(150),
    phone                VARCHAR(20),                      -- E.164, e.g. +923001234567
    whatsapp_opt_in      BOOLEAN      NOT NULL DEFAULT FALSE,   -- may we message on WhatsApp
    shopify_customer_id  BIGINT,                           -- null if not from Shopify
    created_at           TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at           TIMESTAMPTZ  NOT NULL DEFAULT now(),
    UNIQUE (org_id, customer_id),
    UNIQUE (org_id, shopify_customer_id)                   -- nulls do not clash
);

-- ---------------------------------------------------------------------
-- 2. products (one row = one sellable SKU)
-- ---------------------------------------------------------------------
CREATE TABLE products (
    product_id          BIGSERIAL PRIMARY KEY,
    org_id              BIGINT        NOT NULL REFERENCES organisations(org_id),
    sku                 VARCHAR(64)   NOT NULL,
    name                VARCHAR(200)  NOT NULL,
    price               NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (price >= 0),
    shopify_variant_id  BIGINT,                            -- links Shopify line items to this SKU
    is_active           BOOLEAN       NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),
    UNIQUE (org_id, product_id),
    UNIQUE (org_id, sku),
    UNIQUE (org_id, shopify_variant_id)
);

-- ---------------------------------------------------------------------
-- 3. inventory_levels (one stock row per product; one location for FYP-I)
-- available = on_hand - reserved, worked out by the database
-- ---------------------------------------------------------------------
CREATE TABLE inventory_levels (
    product_id     BIGINT      PRIMARY KEY,
    org_id         BIGINT      NOT NULL,
    on_hand        INT         NOT NULL DEFAULT 0 CHECK (on_hand >= 0),
    reserved       INT         NOT NULL DEFAULT 0 CHECK (reserved >= 0),
    available      INT         GENERATED ALWAYS AS (on_hand - reserved) STORED,
    reorder_level  INT         NOT NULL DEFAULT 0 CHECK (reorder_level >= 0),   -- "low stock" below this
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (reserved <= on_hand),
    FOREIGN KEY (org_id, product_id) REFERENCES products (org_id, product_id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------------
-- 4. orders
-- status: new (not checked) -> ready (stock reserved) or short (shortage)
--         -> fulfilled; or cancelled at any point
-- source: shopify, manual, sample (demo data, labelled in the dashboard)
-- ---------------------------------------------------------------------
CREATE TABLE orders (
    order_id          BIGSERIAL PRIMARY KEY,
    org_id            BIGINT        NOT NULL REFERENCES organisations(org_id),
    customer_id       BIGINT,
    order_number      VARCHAR(30)   NOT NULL,              -- e.g. #1001
    shopify_order_id  BIGINT,                              -- null if not from Shopify
    source            VARCHAR(20)   NOT NULL DEFAULT 'manual'
                      CHECK (source IN ('shopify', 'manual', 'sample')),
    status            VARCHAR(20)   NOT NULL DEFAULT 'new'
                      CHECK (status IN ('new', 'ready', 'short', 'fulfilled', 'cancelled')),
    total             NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (total >= 0),
    currency          CHAR(3)       NOT NULL DEFAULT 'PKR',
    placed_at         TIMESTAMPTZ   NOT NULL DEFAULT now(),   -- when the customer ordered
    checked_at        TIMESTAMPTZ,                         -- last stock check
    tags              TEXT[]        NOT NULL DEFAULT '{}',    -- e.g. {stock-shortage}, also set in Shopify
    created_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ   NOT NULL DEFAULT now(),
    UNIQUE (org_id, order_id),
    UNIQUE (org_id, order_number),
    UNIQUE (org_id, shopify_order_id),
    FOREIGN KEY (org_id, customer_id) REFERENCES customers (org_id, customer_id)
);
CREATE INDEX ix_orders_org_status ON orders (org_id, status);

-- ---------------------------------------------------------------------
-- 5. order_items
-- product_id is null when the SKU is not in products (counts as a shortage)
-- short_qty is set by the stock check: how many units are missing
-- ---------------------------------------------------------------------
CREATE TABLE order_items (
    order_item_id  BIGSERIAL PRIMARY KEY,
    org_id         BIGINT        NOT NULL,
    order_id       BIGINT        NOT NULL,
    product_id     BIGINT,
    sku            VARCHAR(64)   NOT NULL,
    name           VARCHAR(200)  NOT NULL,
    quantity       INT           NOT NULL CHECK (quantity > 0),
    unit_price     NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
    short_qty      INT           NOT NULL DEFAULT 0 CHECK (short_qty >= 0),
    FOREIGN KEY (org_id, order_id)   REFERENCES orders   (org_id, order_id) ON DELETE CASCADE,
    FOREIGN KEY (org_id, product_id) REFERENCES products (org_id, product_id)
);
CREATE INDEX ix_order_items_order ON order_items (order_id);

-- ---------------------------------------------------------------------
-- 6. inventory_movements (every stock change, for the history and audit)
-- qty_change: + adds to on_hand or reserved, - takes away
-- ---------------------------------------------------------------------
CREATE TABLE inventory_movements (
    movement_id  BIGSERIAL PRIMARY KEY,
    org_id       BIGINT       NOT NULL,
    product_id   BIGINT       NOT NULL,
    order_id     BIGINT,
    reason       VARCHAR(20)  NOT NULL
                 CHECK (reason IN ('restock', 'adjustment', 'reserve', 'release', 'fulfil')),
    qty_change   INT          NOT NULL CHECK (qty_change <> 0),
    note         VARCHAR(200),
    created_by   VARCHAR(100) NOT NULL,                    -- e.g. "user:3", "owner", "agent:inventory"
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    FOREIGN KEY (org_id, product_id) REFERENCES products (org_id, product_id) ON DELETE CASCADE,
    FOREIGN KEY (org_id, order_id)   REFERENCES orders   (org_id, order_id)
);
CREATE INDEX ix_movements_product ON inventory_movements (product_id, created_at DESC);

-- ---------------------------------------------------------------------
-- 7. messages (customer notifications)
-- status: draft (written by the agent) -> approved (by staff) -> sent / failed
--         or cancelled. Nothing is sent without approval.
-- ---------------------------------------------------------------------
CREATE TABLE messages (
    message_id           BIGSERIAL PRIMARY KEY,
    org_id               BIGINT       NOT NULL REFERENCES organisations(org_id),
    customer_id          BIGINT,
    order_id             BIGINT,
    channel              VARCHAR(20)  NOT NULL DEFAULT 'whatsapp'
                         CHECK (channel IN ('whatsapp', 'email')),
    to_address           VARCHAR(150) NOT NULL,            -- phone or email; masked when shown in logs
    body                 TEXT         NOT NULL,
    status               VARCHAR(20)  NOT NULL DEFAULT 'draft'
                         CHECK (status IN ('draft', 'approved', 'sent', 'failed', 'cancelled')),
    provider_message_id  VARCHAR(100),                     -- id from WhatsApp/email, or "sample-..."
    error                VARCHAR(500),
    run_id               BIGINT,                           -- the agent run that wrote it, if any
    created_by           VARCHAR(100) NOT NULL,
    approved_by          VARCHAR(100),
    approved_at          TIMESTAMPTZ,
    sent_at              TIMESTAMPTZ,
    created_at           TIMESTAMPTZ  NOT NULL DEFAULT now(),
    UNIQUE (org_id, message_id),
    FOREIGN KEY (org_id, customer_id) REFERENCES customers (org_id, customer_id),
    FOREIGN KEY (org_id, order_id)    REFERENCES orders    (org_id, order_id)
);
CREATE INDEX ix_messages_org_status ON messages (org_id, status);

-- ---------------------------------------------------------------------
-- 8. agent_runs (one request to Sageant, e.g. "check today's new orders")
-- status: running -> done / failed; waiting = needs a person (e.g. approve messages)
-- ---------------------------------------------------------------------
CREATE TABLE agent_runs (
    run_id        BIGSERIAL PRIMARY KEY,
    org_id        BIGINT       NOT NULL REFERENCES organisations(org_id),
    request_text  TEXT         NOT NULL,
    intent        VARCHAR(30),                             -- chosen by the supervisor, e.g. check_orders
    status        VARCHAR(20)  NOT NULL DEFAULT 'running'
                  CHECK (status IN ('running', 'waiting', 'done', 'failed')),
    summary       TEXT,
    started_by    VARCHAR(100) NOT NULL,
    started_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    finished_at   TIMESTAMPTZ,
    UNIQUE (org_id, run_id)
);
CREATE INDEX ix_agent_runs_org_started ON agent_runs (org_id, started_at DESC);

ALTER TABLE messages
    ADD FOREIGN KEY (org_id, run_id) REFERENCES agent_runs (org_id, run_id);

-- ---------------------------------------------------------------------
-- 9. agent_steps (every tool call an agent makes; input/output already masked)
-- ---------------------------------------------------------------------
CREATE TABLE agent_steps (
    step_id      BIGSERIAL PRIMARY KEY,
    org_id       BIGINT       NOT NULL,
    run_id       BIGINT       NOT NULL,
    step_no      INT          NOT NULL,
    agent        VARCHAR(30)  NOT NULL
                 CHECK (agent IN ('supervisor', 'order', 'inventory', 'notification')),
    tool         VARCHAR(60)  NOT NULL,                    -- e.g. check_stock
    input        JSONB,
    output       JSONB,
    status       VARCHAR(10)  NOT NULL CHECK (status IN ('ok', 'error')),
    duration_ms  INT,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    UNIQUE (run_id, step_no),
    FOREIGN KEY (org_id, run_id) REFERENCES agent_runs (org_id, run_id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------------
-- 10. permission rows for the new menus (codes match shared/lib/access.js)
-- Safe to run twice: existing codes are skipped.
-- ---------------------------------------------------------------------
INSERT INTO permissions (code, description) VALUES
    ('orders.create',     'Create orders'),
    ('orders.read',       'View orders'),
    ('orders.update',     'Edit orders, run stock checks'),
    ('orders.delete',     'Cancel orders'),
    ('inventory.create',  'Add products'),
    ('inventory.read',    'View products and stock'),
    ('inventory.update',  'Edit products, change stock'),
    ('inventory.delete',  'Deactivate products'),
    ('messages.create',   'Write customer messages'),
    ('messages.read',     'View customer messages'),
    ('messages.update',   'Approve and send customer messages'),
    ('messages.delete',   'Cancel customer messages'),
    ('agent_runs.read',   'View agent runs and steps')
ON CONFLICT (code) DO NOTHING;
