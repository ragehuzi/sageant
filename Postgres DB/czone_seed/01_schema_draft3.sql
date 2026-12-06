-- Sageant database schema, Draft 3 (PostgreSQL 16).
-- Copied from the project file sageant_schema_draft3.sql (comments shortened, SQL unchanged).
-- Only needed if your database does not already have these tables.

CREATE TABLE organisations (
    org_id        BIGSERIAL PRIMARY KEY,
    name          VARCHAR(150) NOT NULL,
    website       VARCHAR(255),
    timezone      VARCHAR(50)  NOT NULL DEFAULT 'Asia/Karachi',
    currency      CHAR(3)      NOT NULL DEFAULT 'PKR',
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE users (
    user_id        BIGSERIAL PRIMARY KEY,
    org_id         BIGINT       NOT NULL REFERENCES organisations(org_id),
    full_name      VARCHAR(150) NOT NULL,
    email          VARCHAR(150) NOT NULL,
    phone          VARCHAR(20),
    password_hash  TEXT         NOT NULL,
    is_active      BOOLEAN      NOT NULL DEFAULT TRUE,
    last_login_at  TIMESTAMPTZ,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    UNIQUE (email),
    UNIQUE (org_id, user_id)
);

CREATE TABLE customers (
    customer_id          BIGSERIAL PRIMARY KEY,
    org_id               BIGINT       NOT NULL REFERENCES organisations(org_id),
    full_name            VARCHAR(150),
    email                VARCHAR(150),
    phone_e164           VARCHAR(20),
    default_address      JSONB,
    whatsapp_opt_in      BOOLEAN      NOT NULL DEFAULT FALSE,
    whatsapp_opt_in_at   TIMESTAMPTZ,
    last_inbound_at      TIMESTAMPTZ,
    notes                TEXT,
    created_at           TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at           TIMESTAMPTZ  NOT NULL DEFAULT now(),
    UNIQUE (org_id, customer_id)
);
CREATE INDEX ix_customers_phone ON customers (org_id, phone_e164);
CREATE INDEX ix_customers_email ON customers (org_id, email);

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

CREATE TABLE product_variants (
    variant_id           BIGSERIAL PRIMARY KEY,
    org_id               BIGINT        NOT NULL,
    product_id           BIGINT        NOT NULL,
    sku                  VARCHAR(100)  NOT NULL,
    title                VARCHAR(255),
    price                NUMERIC(12,2) NOT NULL CHECK (price >= 0),
    attributes           JSONB         NOT NULL DEFAULT '{}',
    low_stock_threshold  INT           NOT NULL DEFAULT 5 CHECK (low_stock_threshold >= 0),
    created_at           TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at           TIMESTAMPTZ   NOT NULL DEFAULT now(),
    UNIQUE (org_id, variant_id),
    UNIQUE (org_id, product_id, variant_id),
    UNIQUE (org_id, sku),
    FOREIGN KEY (org_id, product_id) REFERENCES products (org_id, product_id)
);

CREATE TABLE product_images (
    image_id      BIGSERIAL PRIMARY KEY,
    org_id        BIGINT       NOT NULL,
    product_id    BIGINT       NOT NULL,
    variant_id    BIGINT,
    storage_key   VARCHAR(500) NOT NULL,
    alt_text      VARCHAR(255),
    content_type  VARCHAR(50)  NOT NULL
                  CHECK (content_type IN ('image/jpeg','image/png','image/webp')),
    size_bytes    INT          NOT NULL CHECK (size_bytes > 0),
    width_px      INT,
    height_px     INT,
    sort_order    INT          NOT NULL DEFAULT 0,
    is_primary    BOOLEAN      NOT NULL DEFAULT FALSE,
    uploaded_by   BIGINT,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    UNIQUE (storage_key),
    FOREIGN KEY (org_id, product_id) REFERENCES products (org_id, product_id) ON DELETE CASCADE,
    FOREIGN KEY (org_id, product_id, variant_id)
        REFERENCES product_variants (org_id, product_id, variant_id) ON DELETE CASCADE,
    FOREIGN KEY (org_id, uploaded_by) REFERENCES users (org_id, user_id)
);
CREATE UNIQUE INDEX ux_images_primary_product ON product_images (org_id, product_id)
    WHERE is_primary AND variant_id IS NULL;
CREATE UNIQUE INDEX ux_images_primary_variant ON product_images (org_id, variant_id)
    WHERE is_primary AND variant_id IS NOT NULL;
CREATE INDEX ix_images_gallery ON product_images (org_id, product_id, variant_id, sort_order);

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

CREATE TABLE suppliers (
    supplier_id   BIGSERIAL PRIMARY KEY,
    org_id        BIGINT       NOT NULL REFERENCES organisations(org_id),
    name          VARCHAR(150) NOT NULL,
    email         VARCHAR(150),
    phone         VARCHAR(20),
    address       TEXT,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    UNIQUE (org_id, supplier_id)
);

CREATE TABLE purchases (
    purchase_id      BIGSERIAL PRIMARY KEY,
    org_id           BIGINT        NOT NULL,
    supplier_id      BIGINT        NOT NULL,
    status           VARCHAR(30)   NOT NULL DEFAULT 'DRAFT'
                     CHECK (status IN ('DRAFT','ORDERED','PARTIALLY_RECEIVED','RECEIVED','CANCELLED')),
    payment_status   VARCHAR(20)   NOT NULL DEFAULT 'UNPAID'
                     CHECK (payment_status IN ('UNPAID','PARTIAL','PAID')),
    subtotal         NUMERIC(12,2) NOT NULL DEFAULT 0,
    discount_total   NUMERIC(12,2) NOT NULL DEFAULT 0,
    total            NUMERIC(12,2) NOT NULL DEFAULT 0,
    created_by       BIGINT,
    created_at       TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ   NOT NULL DEFAULT now(),
    UNIQUE (org_id, purchase_id),
    FOREIGN KEY (org_id, supplier_id) REFERENCES suppliers (org_id, supplier_id),
    FOREIGN KEY (org_id, created_by)  REFERENCES users (org_id, user_id)
);

CREATE TABLE purchase_items (
    purchase_item_id   BIGSERIAL PRIMARY KEY,
    org_id             BIGINT        NOT NULL,
    purchase_id        BIGINT        NOT NULL,
    variant_id         BIGINT        NOT NULL,
    quantity           INT           NOT NULL CHECK (quantity > 0),
    received_quantity  INT           NOT NULL DEFAULT 0
                       CHECK (received_quantity >= 0 AND received_quantity <= quantity),
    unit_cost          NUMERIC(12,2) NOT NULL CHECK (unit_cost >= 0),
    discount           NUMERIC(12,2) NOT NULL DEFAULT 0,
    line_total         NUMERIC(12,2) NOT NULL,
    FOREIGN KEY (org_id, purchase_id) REFERENCES purchases (org_id, purchase_id) ON DELETE CASCADE,
    FOREIGN KEY (org_id, variant_id)  REFERENCES product_variants (org_id, variant_id)
);

CREATE TABLE orders (
    order_id        BIGSERIAL PRIMARY KEY,
    org_id          BIGINT        NOT NULL,
    customer_id     BIGINT,
    order_number    VARCHAR(30),
    order_status    VARCHAR(20)   NOT NULL DEFAULT 'PENDING'
                    CHECK (order_status IN ('PENDING','CONFIRMED','SHORTAGE',
                                            'CANCELLED','COMPLETED')),
    payment_status  VARCHAR(20)   NOT NULL DEFAULT 'UNPAID'
                    CHECK (payment_status IN ('UNPAID','PARTIAL','PAID','REFUNDED')),
    payment_method  VARCHAR(20)   CHECK (payment_method IN ('COD','CARD','BANK_TRANSFER','WALLET')),
    currency        CHAR(3)       NOT NULL DEFAULT 'PKR',
    subtotal        NUMERIC(12,2) NOT NULL DEFAULT 0,
    discount_total  NUMERIC(12,2) NOT NULL DEFAULT 0,
    shipping_total  NUMERIC(12,2) NOT NULL DEFAULT 0,
    total           NUMERIC(12,2) NOT NULL DEFAULT 0,
    tags            TEXT[]        NOT NULL DEFAULT '{}',
    shipping_address JSONB,
    placed_at       TIMESTAMPTZ   NOT NULL DEFAULT now(),
    created_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
    UNIQUE (org_id, order_id),
    UNIQUE (org_id, order_number),
    FOREIGN KEY (org_id, customer_id) REFERENCES customers (org_id, customer_id)
);
CREATE INDEX ix_orders_status ON orders (org_id, order_status, placed_at DESC);

CREATE TABLE order_items (
    order_item_id   BIGSERIAL PRIMARY KEY,
    org_id          BIGINT        NOT NULL,
    order_id        BIGINT        NOT NULL,
    variant_id      BIGINT,
    sku_snapshot    VARCHAR(100),
    title_snapshot  VARCHAR(255)  NOT NULL,
    quantity        INT           NOT NULL CHECK (quantity > 0),
    unit_price      NUMERIC(12,2) NOT NULL,
    discount        NUMERIC(12,2) NOT NULL DEFAULT 0,
    line_total      NUMERIC(12,2) NOT NULL,
    allocated_qty   INT           NOT NULL DEFAULT 0,
    short_qty       INT           NOT NULL DEFAULT 0,
    CHECK (allocated_qty >= 0 AND short_qty >= 0
           AND allocated_qty + short_qty <= quantity),
    FOREIGN KEY (org_id, order_id)   REFERENCES orders (org_id, order_id) ON DELETE CASCADE,
    FOREIGN KEY (org_id, variant_id) REFERENCES product_variants (org_id, variant_id)
);

CREATE TABLE inventory_movements (
    movement_id      BIGSERIAL PRIMARY KEY,
    org_id           BIGINT      NOT NULL,
    variant_id       BIGINT      NOT NULL,
    reason           VARCHAR(30) NOT NULL
                     CHECK (reason IN ('PURCHASE_RECEIPT','RESERVE','RELEASE',
                                       'SALE','RETURN','ADJUSTMENT')),
    on_hand_change   INT         NOT NULL DEFAULT 0,
    reserved_change  INT         NOT NULL DEFAULT 0,
    reference_type   VARCHAR(30)
                     CHECK (reference_type IN ('ORDER','PURCHASE','MANUAL')),
    reference_id     BIGINT,
    note             TEXT,
    created_by       BIGINT,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (on_hand_change <> 0 OR reserved_change <> 0),
    FOREIGN KEY (org_id, variant_id) REFERENCES product_variants (org_id, variant_id),
    FOREIGN KEY (org_id, created_by) REFERENCES users (org_id, user_id)
);
CREATE INDEX ix_movements_variant ON inventory_movements (org_id, variant_id, created_at);

CREATE TABLE messages (
    message_id           BIGSERIAL PRIMARY KEY,
    org_id               BIGINT      NOT NULL,
    customer_id          BIGINT,
    order_id             BIGINT,
    channel              VARCHAR(20) NOT NULL CHECK (channel IN ('WHATSAPP','EMAIL')),
    direction            VARCHAR(10) NOT NULL CHECK (direction IN ('INBOUND','OUTBOUND')),
    template_name        VARCHAR(100),
    body                 TEXT,
    provider_message_id  VARCHAR(255),
    status               VARCHAR(20) NOT NULL DEFAULT 'QUEUED'
                         CHECK (status IN ('QUEUED','SENT','DELIVERED','READ','FAILED','RECEIVED')),
    error                TEXT,
    sent_by              BIGINT,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
    status_updated_at    TIMESTAMPTZ,
    UNIQUE (channel, provider_message_id),
    FOREIGN KEY (org_id, customer_id) REFERENCES customers (org_id, customer_id),
    FOREIGN KEY (org_id, order_id)    REFERENCES orders (org_id, order_id),
    FOREIGN KEY (org_id, sent_by)     REFERENCES users (org_id, user_id)
);
CREATE INDEX ix_messages_customer ON messages (org_id, customer_id, created_at DESC);
