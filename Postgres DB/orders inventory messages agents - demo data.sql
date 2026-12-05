-- =====================================================================
-- Sageant demo data for organisation 1 ("Demo Shop")
-- Run AFTER "orders inventory messages agents - schema.sql", as `huzaifa`,
-- on the `sageant` database. Optional: skip it if you don't want demo rows.
--
-- Adds: 8 products with stock, 8 customers (fake +92300000xxxx numbers),
-- 3 older orders (2 fulfilled, 1 ready) and 5 new orders waiting for a stock check.
-- #1005, #1007 and #1008 will come out short, so the agents have work to do.
--
-- All-or-nothing: if anything fails (e.g. it was already run), nothing is added.
-- =====================================================================

-- stop early with a clear message if organisation 1 is missing
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM organisations WHERE org_id = 1) THEN
        RAISE EXCEPTION 'Organisation 1 not found. Change org_id 1 in this file to your organisation.';
    END IF;
END $$;

-- ---------------------------------------------------------------------
-- products + stock
-- ---------------------------------------------------------------------
INSERT INTO products (org_id, sku, name, price) VALUES
    (1, 'LWN-IND-01', 'Lawn suit, indigo print',     4500),
    (1, 'LWN-ROS-02', 'Lawn suit, rose block print', 4800),
    (1, 'KRT-WHT-03', 'Cotton kurta, white',         2900),
    (1, 'KRT-OLV-04', 'Cotton kurta, olive',         2900),
    (1, 'DUP-CHF-05', 'Chiffon dupatta, sage',       1800),
    (1, 'SHL-WOL-06', 'Wool shawl, charcoal',        6500),
    (1, 'TRS-CTN-07', 'Cotton trousers, beige',      2200),
    (1, 'KHS-BLK-08', 'Khussa, black',               3200);

-- on hand, reserved (2 kurtas are held for ready order #1003), reorder level
INSERT INTO inventory_levels (product_id, org_id, on_hand, reserved, reorder_level)
SELECT p.product_id, 1, v.on_hand, v.reserved, v.reorder_level
FROM (VALUES
    ('LWN-IND-01', 12, 0, 5),
    ('LWN-ROS-02',  3, 0, 5),
    ('KRT-WHT-03', 20, 2, 6),
    ('KRT-OLV-04',  0, 0, 6),
    ('DUP-CHF-05',  8, 0, 4),
    ('SHL-WOL-06',  2, 0, 3),
    ('TRS-CTN-07', 15, 0, 5),
    ('KHS-BLK-08',  6, 0, 4)
) AS v(sku, on_hand, reserved, reorder_level)
JOIN products p ON p.org_id = 1 AND p.sku = v.sku;

-- ---------------------------------------------------------------------
-- customers (fake numbers, never real people)
-- ---------------------------------------------------------------------
INSERT INTO customers (org_id, full_name, email, phone, whatsapp_opt_in) VALUES
    (1, 'Ayesha Khan',   'ayesha@example.com',  '+923000000101', TRUE),
    (1, 'Bilal Ahmed',   'bilal@example.com',   '+923000000102', TRUE),
    (1, 'Sana Malik',    'sana@example.com',    '+923000000103', TRUE),
    (1, 'Usman Tariq',   'usman@example.com',   '+923000000104', TRUE),
    (1, 'Hira Siddiqui', 'hira@example.com',    '+923000000105', TRUE),
    (1, 'Fahad Raza',    'fahad@example.com',   '+923000000106', FALSE),
    (1, 'Mahnoor Ali',   'mahnoor@example.com', NULL,            FALSE),
    (1, 'Zain Qureshi',  'zain@example.com',    '+923000000108', TRUE);

-- ---------------------------------------------------------------------
-- orders (source 'sample' = demo data, labelled in the app)
-- ---------------------------------------------------------------------
INSERT INTO orders (org_id, customer_id, order_number, shopify_order_id, source, status, placed_at, checked_at)
SELECT 1, c.customer_id, v.num, 5500000000 + substr(v.num, 2)::bigint, 'sample', v.status,
       now() - v.ago,
       CASE WHEN v.status = 'new' THEN NULL ELSE now() - v.ago + interval '5 minutes' END
FROM (VALUES
    ('#1001', 'ayesha@example.com', 'fulfilled', interval '3 days'),
    ('#1002', 'bilal@example.com',  'fulfilled', interval '2 days'),
    ('#1003', 'sana@example.com',   'ready',     interval '1 day'),
    ('#1004', 'usman@example.com',  'new',       interval '95 minutes'),
    ('#1005', 'hira@example.com',   'new',       interval '80 minutes'),
    ('#1006', 'ayesha@example.com', 'new',       interval '60 minutes'),
    ('#1007', 'zain@example.com',   'new',       interval '42 minutes'),
    ('#1008', 'bilal@example.com',  'new',       interval '20 minutes')
) AS v(num, email, status, ago)
JOIN customers c ON c.org_id = 1 AND c.email = v.email;

INSERT INTO order_items (org_id, order_id, product_id, sku, name, quantity, unit_price)
SELECT 1, o.order_id, p.product_id, p.sku, p.name, v.qty, p.price
FROM (VALUES
    ('#1001', 'LWN-IND-01', 1),
    ('#1001', 'DUP-CHF-05', 1),
    ('#1002', 'TRS-CTN-07', 2),
    ('#1003', 'KRT-WHT-03', 2),
    ('#1004', 'LWN-IND-01', 2),
    ('#1005', 'KRT-OLV-04', 1),
    ('#1005', 'TRS-CTN-07', 1),
    ('#1006', 'LWN-ROS-02', 2),
    ('#1007', 'SHL-WOL-06', 3),
    ('#1008', 'LWN-ROS-02', 2),
    ('#1008', 'KHS-BLK-08', 1)
) AS v(num, sku, qty)
JOIN orders o   ON o.org_id = 1 AND o.order_number = v.num
JOIN products p ON p.org_id = 1 AND p.sku = v.sku;

-- order totals = sum of their items
UPDATE orders o
SET total = (SELECT sum(i.quantity * i.unit_price) FROM order_items i WHERE i.order_id = o.order_id)
WHERE o.org_id = 1;

-- stock history: the 2 kurtas reserved for #1003
INSERT INTO inventory_movements (org_id, product_id, order_id, reason, qty_change, note, created_by)
SELECT 1, p.product_id, o.order_id, 'reserve', 2, 'Demo data', 'seed'
FROM products p
JOIN orders o ON o.org_id = 1 AND o.order_number = '#1003'
WHERE p.org_id = 1 AND p.sku = 'KRT-WHT-03';
