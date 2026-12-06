-- Czone-style demo catalogue: 50 products, categories, variants and starting stock.
-- Safe to run more than once: existing rows are skipped.
-- Needs the Sageant Draft 3 schema. Prices are demo data (see README).
BEGIN;

-- Organisation. Change the name here if your demo shop already exists under another name.
INSERT INTO organisations (name, website) SELECT 'Sageant Demo Shop', 'https://czone.com.pk'
WHERE NOT EXISTS (SELECT 1 FROM organisations WHERE name = 'Sageant Demo Shop');

-- Categories (top level, then sub-categories)
INSERT INTO categories (org_id, category_name, parent_category_id)
SELECT o.org_id, 'Laptops', NULL FROM organisations o WHERE o.name = 'Sageant Demo Shop'
ON CONFLICT DO NOTHING;
INSERT INTO categories (org_id, category_name, parent_category_id)
SELECT o.org_id, 'Processors', NULL FROM organisations o WHERE o.name = 'Sageant Demo Shop'
ON CONFLICT DO NOTHING;
INSERT INTO categories (org_id, category_name, parent_category_id)
SELECT o.org_id, 'Printers', NULL FROM organisations o WHERE o.name = 'Sageant Demo Shop'
ON CONFLICT DO NOTHING;
INSERT INTO categories (org_id, category_name, parent_category_id)
SELECT o.org_id, 'Monitors', NULL FROM organisations o WHERE o.name = 'Sageant Demo Shop'
ON CONFLICT DO NOTHING;
INSERT INTO categories (org_id, category_name, parent_category_id)
SELECT o.org_id, 'Memory and Storage', NULL FROM organisations o WHERE o.name = 'Sageant Demo Shop'
ON CONFLICT DO NOTHING;
INSERT INTO categories (org_id, category_name, parent_category_id)
SELECT o.org_id, 'Cooling', NULL FROM organisations o WHERE o.name = 'Sageant Demo Shop'
ON CONFLICT DO NOTHING;
INSERT INTO categories (org_id, category_name, parent_category_id)
SELECT o.org_id, 'Gaming Laptops', p.category_id FROM organisations o
JOIN categories p ON p.org_id = o.org_id AND p.category_name = 'Laptops' AND p.parent_category_id IS NULL
WHERE o.name = 'Sageant Demo Shop'
ON CONFLICT DO NOTHING;
INSERT INTO categories (org_id, category_name, parent_category_id)
SELECT o.org_id, 'Business Laptops', p.category_id FROM organisations o
JOIN categories p ON p.org_id = o.org_id AND p.category_name = 'Laptops' AND p.parent_category_id IS NULL
WHERE o.name = 'Sageant Demo Shop'
ON CONFLICT DO NOTHING;
INSERT INTO categories (org_id, category_name, parent_category_id)
SELECT o.org_id, 'Everyday Laptops', p.category_id FROM organisations o
JOIN categories p ON p.org_id = o.org_id AND p.category_name = 'Laptops' AND p.parent_category_id IS NULL
WHERE o.name = 'Sageant Demo Shop'
ON CONFLICT DO NOTHING;
INSERT INTO categories (org_id, category_name, parent_category_id)
SELECT o.org_id, 'Ultrabooks', p.category_id FROM organisations o
JOIN categories p ON p.org_id = o.org_id AND p.category_name = 'Laptops' AND p.parent_category_id IS NULL
WHERE o.name = 'Sageant Demo Shop'
ON CONFLICT DO NOTHING;
INSERT INTO categories (org_id, category_name, parent_category_id)
SELECT o.org_id, 'AMD', p.category_id FROM organisations o
JOIN categories p ON p.org_id = o.org_id AND p.category_name = 'Processors' AND p.parent_category_id IS NULL
WHERE o.name = 'Sageant Demo Shop'
ON CONFLICT DO NOTHING;
INSERT INTO categories (org_id, category_name, parent_category_id)
SELECT o.org_id, 'Intel', p.category_id FROM organisations o
JOIN categories p ON p.org_id = o.org_id AND p.category_name = 'Processors' AND p.parent_category_id IS NULL
WHERE o.name = 'Sageant Demo Shop'
ON CONFLICT DO NOTHING;
INSERT INTO categories (org_id, category_name, parent_category_id)
SELECT o.org_id, 'Inkjet Tank', p.category_id FROM organisations o
JOIN categories p ON p.org_id = o.org_id AND p.category_name = 'Printers' AND p.parent_category_id IS NULL
WHERE o.name = 'Sageant Demo Shop'
ON CONFLICT DO NOTHING;
INSERT INTO categories (org_id, category_name, parent_category_id)
SELECT o.org_id, 'Laser Printers', p.category_id FROM organisations o
JOIN categories p ON p.org_id = o.org_id AND p.category_name = 'Printers' AND p.parent_category_id IS NULL
WHERE o.name = 'Sageant Demo Shop'
ON CONFLICT DO NOTHING;
INSERT INTO categories (org_id, category_name, parent_category_id)
SELECT o.org_id, 'Multifunction Printers', p.category_id FROM organisations o
JOIN categories p ON p.org_id = o.org_id AND p.category_name = 'Printers' AND p.parent_category_id IS NULL
WHERE o.name = 'Sageant Demo Shop'
ON CONFLICT DO NOTHING;
INSERT INTO categories (org_id, category_name, parent_category_id)
SELECT o.org_id, 'Professional', p.category_id FROM organisations o
JOIN categories p ON p.org_id = o.org_id AND p.category_name = 'Monitors' AND p.parent_category_id IS NULL
WHERE o.name = 'Sageant Demo Shop'
ON CONFLICT DO NOTHING;
INSERT INTO categories (org_id, category_name, parent_category_id)
SELECT o.org_id, 'Gaming', p.category_id FROM organisations o
JOIN categories p ON p.org_id = o.org_id AND p.category_name = 'Monitors' AND p.parent_category_id IS NULL
WHERE o.name = 'Sageant Demo Shop'
ON CONFLICT DO NOTHING;
INSERT INTO categories (org_id, category_name, parent_category_id)
SELECT o.org_id, 'Office', p.category_id FROM organisations o
JOIN categories p ON p.org_id = o.org_id AND p.category_name = 'Monitors' AND p.parent_category_id IS NULL
WHERE o.name = 'Sageant Demo Shop'
ON CONFLICT DO NOTHING;
INSERT INTO categories (org_id, category_name, parent_category_id)
SELECT o.org_id, 'RAM', p.category_id FROM organisations o
JOIN categories p ON p.org_id = o.org_id AND p.category_name = 'Memory and Storage' AND p.parent_category_id IS NULL
WHERE o.name = 'Sageant Demo Shop'
ON CONFLICT DO NOTHING;
INSERT INTO categories (org_id, category_name, parent_category_id)
SELECT o.org_id, 'SSD', p.category_id FROM organisations o
JOIN categories p ON p.org_id = o.org_id AND p.category_name = 'Memory and Storage' AND p.parent_category_id IS NULL
WHERE o.name = 'Sageant Demo Shop'
ON CONFLICT DO NOTHING;
INSERT INTO categories (org_id, category_name, parent_category_id)
SELECT o.org_id, 'Hard Drives', p.category_id FROM organisations o
JOIN categories p ON p.org_id = o.org_id AND p.category_name = 'Memory and Storage' AND p.parent_category_id IS NULL
WHERE o.name = 'Sageant Demo Shop'
ON CONFLICT DO NOTHING;
INSERT INTO categories (org_id, category_name, parent_category_id)
SELECT o.org_id, 'Air Coolers', p.category_id FROM organisations o
JOIN categories p ON p.org_id = o.org_id AND p.category_name = 'Cooling' AND p.parent_category_id IS NULL
WHERE o.name = 'Sageant Demo Shop'
ON CONFLICT DO NOTHING;
INSERT INTO categories (org_id, category_name, parent_category_id)
SELECT o.org_id, 'Liquid Coolers', p.category_id FROM organisations o
JOIN categories p ON p.org_id = o.org_id AND p.category_name = 'Cooling' AND p.parent_category_id IS NULL
WHERE o.name = 'Sageant Demo Shop'
ON CONFLICT DO NOTHING;
INSERT INTO categories (org_id, category_name, parent_category_id)
SELECT o.org_id, 'Case Fans', p.category_id FROM organisations o
JOIN categories p ON p.org_id = o.org_id AND p.category_name = 'Cooling' AND p.parent_category_id IS NULL
WHERE o.name = 'Sageant Demo Shop'
ON CONFLICT DO NOTHING;

-- HP Victus 15-fa Gaming Laptop
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'HP Victus 15-fa Gaming Laptop', '15.6 inch gaming laptop with Intel Core i5-13420H and NVIDIA GeForce RTX 3050.', '{"brand": "HP", "cpu": "Intel Core i5-13420H", "gpu": "NVIDIA GeForce RTX 3050", "display": "15.6 in FHD", "price_basis": "mixed"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Laptops' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Gaming Laptops' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'HP Victus 15-fa Gaming Laptop');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-LAP-001-8-512', '8GB RAM / 512GB SSD', 234900, '{"ram": "8GB", "storage": "512GB SSD", "price_source": "listing"}'::jsonb, 3
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'HP Victus 15-fa Gaming Laptop'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 3, 2
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-LAP-001-8-512'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-LAP-001-16-512', '16GB RAM / 512GB SSD', 249900, '{"ram": "16GB", "storage": "512GB SSD", "price_source": "estimate"}'::jsonb, 3
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'HP Victus 15-fa Gaming Laptop'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 5, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-LAP-001-16-512'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-LAP-001-16-1T', '16GB RAM / 1TB SSD', 269900, '{"ram": "16GB", "storage": "1TB SSD", "price_source": "estimate"}'::jsonb, 3
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'HP Victus 15-fa Gaming Laptop'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 12, 1
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-LAP-001-16-1T'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- ASUS TUF Gaming F15 FX507
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'ASUS TUF Gaming F15 FX507', '15.6 inch gaming laptop with Intel Core i7-13620H and NVIDIA GeForce RTX 4060.', '{"brand": "ASUS", "cpu": "Intel Core i7-13620H", "gpu": "NVIDIA GeForce RTX 4060", "display": "15.6 in FHD 144Hz", "price_basis": "mixed"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Laptops' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Gaming Laptops' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'ASUS TUF Gaming F15 FX507');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-LAP-002-16-512', '16GB RAM / 512GB SSD', 359000, '{"ram": "16GB", "storage": "512GB SSD", "price_source": "listing"}'::jsonb, 3
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'ASUS TUF Gaming F15 FX507'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 12, 1
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-LAP-002-16-512'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-LAP-002-16-1T', '16GB RAM / 1TB SSD', 379000, '{"ram": "16GB", "storage": "1TB SSD", "price_source": "estimate"}'::jsonb, 3
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'ASUS TUF Gaming F15 FX507'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 11, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-LAP-002-16-1T'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- Acer Predator Helios 18 AI
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'Acer Predator Helios 18 AI', '18 inch flagship gaming laptop with Intel Core Ultra 9 275HX and NVIDIA GeForce RTX 5080.', '{"brand": "Acer", "cpu": "Intel Core Ultra 9 275HX", "gpu": "NVIDIA GeForce RTX 5080", "display": "18 in", "price_basis": "aggregator_listing"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Laptops' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Gaming Laptops' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'Acer Predator Helios 18 AI');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-LAP-003-32-1T', '32GB RAM / 1TB SSD', 970000, '{"ram": "32GB", "storage": "1TB SSD", "price_source": "listing"}'::jsonb, 3
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Acer Predator Helios 18 AI'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 0, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-LAP-003-32-1T'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- Lenovo LOQ 15 Gaming Laptop
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'Lenovo LOQ 15 Gaming Laptop', '15.6 inch entry gaming laptop with Intel Core i5-13450HX and NVIDIA GeForce RTX 3050.', '{"brand": "Lenovo", "cpu": "Intel Core i5-13450HX", "gpu": "NVIDIA GeForce RTX 3050", "display": "15.6 in FHD 144Hz", "price_basis": "estimate"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Laptops' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Gaming Laptops' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'Lenovo LOQ 15 Gaming Laptop');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-LAP-004-12-512', '12GB RAM / 512GB SSD', 255000, '{"ram": "12GB", "storage": "512GB SSD", "price_source": "estimate"}'::jsonb, 3
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Lenovo LOQ 15 Gaming Laptop'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 1, 1
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-LAP-004-12-512'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-LAP-004-16-512', '16GB RAM / 512GB SSD', 268000, '{"ram": "16GB", "storage": "512GB SSD", "price_source": "estimate"}'::jsonb, 3
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Lenovo LOQ 15 Gaming Laptop'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 0, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-LAP-004-16-512'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- MSI Thin 15 B13V
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'MSI Thin 15 B13V', '15.6 inch gaming laptop with Intel Core i5-13420H and NVIDIA GeForce RTX 4050.', '{"brand": "MSI", "cpu": "Intel Core i5-13420H", "gpu": "NVIDIA GeForce RTX 4050", "display": "15.6 in FHD 144Hz", "price_basis": "estimate"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Laptops' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Gaming Laptops' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'MSI Thin 15 B13V');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-LAP-005-16-512', '16GB RAM / 512GB SSD', 249000, '{"ram": "16GB", "storage": "512GB SSD", "price_source": "estimate"}'::jsonb, 3
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'MSI Thin 15 B13V'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 7, 1
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-LAP-005-16-512'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- HP ProBook 440 G11
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'HP ProBook 440 G11', '14 inch business laptop with Intel Core Ultra 5 125U.', '{"brand": "HP", "cpu": "Intel Core Ultra 5 125U", "display": "14 in", "color": "Silver", "price_basis": "mixed"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Laptops' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Business Laptops' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'HP ProBook 440 G11');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-LAP-006-8-512', '8GB RAM / 512GB SSD', 225750, '{"ram": "8GB", "storage": "512GB SSD", "price_source": "listing"}'::jsonb, 3
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'HP ProBook 440 G11'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 2, 1
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-LAP-006-8-512'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-LAP-006-16-512', '16GB RAM / 512GB SSD', 242000, '{"ram": "16GB", "storage": "512GB SSD", "price_source": "estimate"}'::jsonb, 3
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'HP ProBook 440 G11'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 12, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-LAP-006-16-512'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- HP ProBook 450 G10
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'HP ProBook 450 G10', '15.6 inch business laptop with Intel Core i5-1335U.', '{"brand": "HP", "cpu": "Intel Core i5-1335U", "display": "15.6 in FHD", "price_basis": "estimate"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Laptops' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Business Laptops' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'HP ProBook 450 G10');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-LAP-007-8-512', '8GB RAM / 512GB SSD', 215000, '{"ram": "8GB", "storage": "512GB SSD", "price_source": "estimate"}'::jsonb, 3
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'HP ProBook 450 G10'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 5, 2
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-LAP-007-8-512'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-LAP-007-16-512', '16GB RAM / 512GB SSD', 232000, '{"ram": "16GB", "storage": "512GB SSD", "price_source": "estimate"}'::jsonb, 3
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'HP ProBook 450 G10'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 8, 1
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-LAP-007-16-512'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- Dell 15 DC15250
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'Dell 15 DC15250', '15.6 inch everyday laptop with Intel Core i5-1334U and Intel UHD graphics.', '{"brand": "Dell", "cpu": "Intel Core i5-1334U", "gpu": "Intel UHD", "display": "15.6 in FHD", "price_basis": "mixed"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Laptops' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Business Laptops' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'Dell 15 DC15250');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-LAP-008-8-512', '8GB RAM / 512GB SSD', 164000, '{"ram": "8GB", "storage": "512GB SSD", "price_source": "listing"}'::jsonb, 3
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Dell 15 DC15250'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 3, 2
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-LAP-008-8-512'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-LAP-008-16-512', '16GB RAM / 512GB SSD', 179000, '{"ram": "16GB", "storage": "512GB SSD", "price_source": "estimate"}'::jsonb, 3
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Dell 15 DC15250'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 9, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-LAP-008-16-512'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- Lenovo V15 G5
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'Lenovo V15 G5', '15.6 inch budget business laptop with Intel Core i3, 13th generation, DOS.', '{"brand": "Lenovo", "cpu": "Intel Core i3 13th Gen", "os": "DOS", "display": "15.6 in FHD", "price_basis": "aggregator_listing"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Laptops' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Business Laptops' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'Lenovo V15 G5');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-LAP-009-8-256', '8GB RAM / 256GB SSD', 124499, '{"ram": "8GB", "storage": "256GB SSD", "price_source": "listing"}'::jsonb, 3
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Lenovo V15 G5'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 5, 1
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-LAP-009-8-256'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- Dell Inspiron 15 3520
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'Dell Inspiron 15 3520', '15.6 inch everyday laptop with Intel Core i3-1215U.', '{"brand": "Dell", "cpu": "Intel Core i3-1215U", "display": "15.6 in FHD", "price_basis": "estimate"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Laptops' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Everyday Laptops' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'Dell Inspiron 15 3520');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-LAP-010-8-256', '8GB RAM / 256GB SSD', 98000, '{"ram": "8GB", "storage": "256GB SSD", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Dell Inspiron 15 3520'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 37, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-LAP-010-8-256'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-LAP-010-16-256', '16GB RAM / 256GB SSD', 108000, '{"ram": "16GB", "storage": "256GB SSD", "price_source": "estimate"}'::jsonb, 3
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Dell Inspiron 15 3520'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 11, 1
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-LAP-010-16-256'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- ASUS Vivobook 15 X1504
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'ASUS Vivobook 15 X1504', '15.6 inch everyday laptop with Intel Core i5-1335U.', '{"brand": "ASUS", "cpu": "Intel Core i5-1335U", "display": "15.6 in FHD", "price_basis": "estimate"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Laptops' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Everyday Laptops' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'ASUS Vivobook 15 X1504');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-LAP-011-16-512', '16GB RAM / 512GB SSD', 165000, '{"ram": "16GB", "storage": "512GB SSD", "price_source": "estimate"}'::jsonb, 3
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'ASUS Vivobook 15 X1504'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 8, 1
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-LAP-011-16-512'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- Apple MacBook Air 13 inch M4
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'Apple MacBook Air 13 inch M4', '13 inch ultrabook with Apple M4 chip.', '{"brand": "Apple", "chip": "Apple M4", "display": "13.6 in Liquid Retina", "price_basis": "estimate"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Laptops' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Ultrabooks' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'Apple MacBook Air 13 inch M4');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-LAP-012-16-256-MID', '16GB / 256GB / Midnight', 285000, '{"ram": "16GB", "storage": "256GB SSD", "color": "Midnight", "price_source": "estimate"}'::jsonb, 3
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Apple MacBook Air 13 inch M4'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 11, 2
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-LAP-012-16-256-MID'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-LAP-012-16-256-SIL', '16GB / 256GB / Silver', 285000, '{"ram": "16GB", "storage": "256GB SSD", "color": "Silver", "price_source": "estimate"}'::jsonb, 3
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Apple MacBook Air 13 inch M4'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 4, 2
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-LAP-012-16-256-SIL'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-LAP-012-16-512-MID', '16GB / 512GB / Midnight', 345000, '{"ram": "16GB", "storage": "512GB SSD", "color": "Midnight", "price_source": "estimate"}'::jsonb, 3
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Apple MacBook Air 13 inch M4'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 1, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-LAP-012-16-512-MID'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-LAP-012-16-512-SIL', '16GB / 512GB / Silver', 345000, '{"ram": "16GB", "storage": "512GB SSD", "color": "Silver", "price_source": "estimate"}'::jsonb, 3
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Apple MacBook Air 13 inch M4'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 12, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-LAP-012-16-512-SIL'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- HP OmniBook Ultra Flip 14
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'HP OmniBook Ultra Flip 14', '14 inch 2-in-1 laptop with Intel Core Ultra 7 256V and Intel Arc graphics.', '{"brand": "HP", "cpu": "Intel Core Ultra 7 256V", "gpu": "Intel Arc", "display": "14 in touch, 2-in-1", "price_basis": "aggregator_listing"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Laptops' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Ultrabooks' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'HP OmniBook Ultra Flip 14');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-LAP-013-16-1T', '16GB RAM / 1TB SSD', 395000, '{"ram": "16GB", "storage": "1TB SSD", "price_source": "listing"}'::jsonb, 3
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'HP OmniBook Ultra Flip 14'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 10, 1
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-LAP-013-16-1T'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- AMD Ryzen 5 5600
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'AMD Ryzen 5 5600', '6-core, 12-thread AM4 desktop processor.', '{"brand": "AMD", "socket": "AM4", "cores": 6, "threads": 12, "price_basis": "mixed"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Processors' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'AMD' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'AMD Ryzen 5 5600');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-CPU-001-TRAY', 'Tray', 33000, '{"packaging": "Tray", "price_source": "listing"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'AMD Ryzen 5 5600'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 2, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-CPU-001-TRAY'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-CPU-001-BOX', 'Box', 35500, '{"packaging": "Box", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'AMD Ryzen 5 5600'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 35, 1
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-CPU-001-BOX'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- AMD Ryzen 5 5600X
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'AMD Ryzen 5 5600X', '6-core, 12-thread AM4 desktop processor.', '{"brand": "AMD", "socket": "AM4", "cores": 6, "threads": 12, "price_basis": "mixed"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Processors' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'AMD' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'AMD Ryzen 5 5600X');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-CPU-002-TRAY', 'Tray', 34500, '{"packaging": "Tray", "price_source": "listing"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'AMD Ryzen 5 5600X'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 40, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-CPU-002-TRAY'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-CPU-002-BOX', 'Box', 37500, '{"packaging": "Box", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'AMD Ryzen 5 5600X'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 25, 2
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-CPU-002-BOX'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- AMD Ryzen 7 5700X
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'AMD Ryzen 7 5700X', '8-core, 16-thread AM4 desktop processor.', '{"brand": "AMD", "socket": "AM4", "cores": 8, "threads": 16, "price_basis": "mixed"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Processors' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'AMD' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'AMD Ryzen 7 5700X');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-CPU-003-TRAY', 'Tray', 43500, '{"packaging": "Tray", "price_source": "listing"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'AMD Ryzen 7 5700X'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 38, 1
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-CPU-003-TRAY'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-CPU-003-BOX', 'Box', 46500, '{"packaging": "Box", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'AMD Ryzen 7 5700X'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 31, 1
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-CPU-003-BOX'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- AMD Ryzen 7 5800X
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'AMD Ryzen 7 5800X', '8-core, 16-thread AM4 desktop processor.', '{"brand": "AMD", "socket": "AM4", "cores": 8, "threads": 16, "price_basis": "aggregator_listing"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Processors' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'AMD' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'AMD Ryzen 7 5800X');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-CPU-004-TRAY', 'Tray', 52000, '{"packaging": "Tray", "price_source": "listing"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'AMD Ryzen 7 5800X'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 3, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-CPU-004-TRAY'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- AMD Ryzen 5 7500F
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'AMD Ryzen 5 7500F', '6-core, 12-thread AM5 desktop processor, no integrated graphics.', '{"brand": "AMD", "socket": "AM5", "cores": 6, "threads": 12, "price_basis": "aggregator_listing"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Processors' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'AMD' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'AMD Ryzen 5 7500F');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-CPU-005-TRAY', 'Tray', 32500, '{"packaging": "Tray", "price_source": "listing"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'AMD Ryzen 5 7500F'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 0, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-CPU-005-TRAY'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- AMD Ryzen 5 7600X
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'AMD Ryzen 5 7600X', '6-core, 12-thread AM5 desktop processor.', '{"brand": "AMD", "socket": "AM5", "cores": 6, "threads": 12, "price_basis": "mixed"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Processors' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'AMD' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'AMD Ryzen 5 7600X');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-CPU-006-TRAY', 'Tray', 44999, '{"packaging": "Tray", "price_source": "listing"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'AMD Ryzen 5 7600X'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 39, 1
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-CPU-006-TRAY'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-CPU-006-BOX', 'Box', 48000, '{"packaging": "Box", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'AMD Ryzen 5 7600X'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 18, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-CPU-006-BOX'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- AMD Ryzen 7 7800X3D
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'AMD Ryzen 7 7800X3D', '8-core AM5 gaming processor with 3D V-Cache.', '{"brand": "AMD", "socket": "AM5", "cores": 8, "threads": 16, "price_basis": "mixed"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Processors' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'AMD' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'AMD Ryzen 7 7800X3D');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-CPU-007-TRAY', 'Tray', 80500, '{"packaging": "Tray", "price_source": "listing"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'AMD Ryzen 7 7800X3D'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 35, 2
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-CPU-007-TRAY'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-CPU-007-BOX', 'Box', 86000, '{"packaging": "Box", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'AMD Ryzen 7 7800X3D'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 37, 1
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-CPU-007-BOX'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- AMD Ryzen 9 9950X
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'AMD Ryzen 9 9950X', '16-core, 32-thread AM5 desktop processor.', '{"brand": "AMD", "socket": "AM5", "cores": 16, "threads": 32, "price_basis": "aggregator_listing"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Processors' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'AMD' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'AMD Ryzen 9 9950X');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-CPU-008-TRAY', 'Tray', 144500, '{"packaging": "Tray", "price_source": "listing"}'::jsonb, 3
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'AMD Ryzen 9 9950X'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 4, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-CPU-008-TRAY'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- AMD Ryzen 9 9950X3D
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'AMD Ryzen 9 9950X3D', '16-core AM5 processor with 3D V-Cache.', '{"brand": "AMD", "socket": "AM5", "cores": 16, "threads": 32, "price_basis": "aggregator_listing"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Processors' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'AMD' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'AMD Ryzen 9 9950X3D');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-CPU-009-BOX', 'Box', 173999, '{"packaging": "Box", "price_source": "listing"}'::jsonb, 3
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'AMD Ryzen 9 9950X3D'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 5, 1
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-CPU-009-BOX'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- Intel Core i5-12400F
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'Intel Core i5-12400F', '6-core LGA1700 desktop processor, no integrated graphics.', '{"brand": "Intel", "socket": "LGA1700", "cores": 6, "threads": 12, "price_basis": "mixed"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Processors' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Intel' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'Intel Core i5-12400F');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-CPU-010-TRAY', 'Tray', 37500, '{"packaging": "Tray", "price_source": "listing"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Intel Core i5-12400F'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 38, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-CPU-010-TRAY'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-CPU-010-BOX', 'Box', 40500, '{"packaging": "Box", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Intel Core i5-12400F'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 17, 1
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-CPU-010-BOX'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- Intel Core i5-14400F
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'Intel Core i5-14400F', '10-core LGA1700 desktop processor, no integrated graphics.', '{"brand": "Intel", "socket": "LGA1700", "cores": 10, "threads": 16, "price_basis": "mixed"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Processors' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Intel' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'Intel Core i5-14400F');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-CPU-011-TRAY', 'Tray', 43000, '{"packaging": "Tray", "price_source": "listing"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Intel Core i5-14400F'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 36, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-CPU-011-TRAY'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-CPU-011-BOX', 'Box', 46000, '{"packaging": "Box", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Intel Core i5-14400F'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 37, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-CPU-011-BOX'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- Intel Core i7-14700K
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'Intel Core i7-14700K', '20-core unlocked LGA1700 desktop processor.', '{"brand": "Intel", "socket": "LGA1700", "cores": 20, "threads": 28, "price_basis": "mixed"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Processors' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Intel' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'Intel Core i7-14700K');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-CPU-012-TRAY', 'Tray', 112200, '{"packaging": "Tray", "price_source": "listing"}'::jsonb, 3
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Intel Core i7-14700K'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 0, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-CPU-012-TRAY'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-CPU-012-BOX', 'Box', 118000, '{"packaging": "Box", "price_source": "estimate"}'::jsonb, 3
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Intel Core i7-14700K'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 1, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-CPU-012-BOX'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- Intel Core i9-14900K / 14900KF
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'Intel Core i9-14900K / 14900KF', '24-core unlocked LGA1700 desktop processor. KF has no integrated graphics.', '{"brand": "Intel", "socket": "LGA1700", "cores": 24, "threads": 32, "price_basis": "aggregator_listing"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Processors' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Intel' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'Intel Core i9-14900K / 14900KF');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-CPU-013-K-BOX', '14900K Box', 132000, '{"model": "14900K", "packaging": "Box", "price_source": "listing"}'::jsonb, 3
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Intel Core i9-14900K / 14900KF'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 0, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-CPU-013-K-BOX'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-CPU-013-KF-BOX', '14900KF Box', 127900, '{"model": "14900KF", "packaging": "Box", "price_source": "listing"}'::jsonb, 3
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Intel Core i9-14900K / 14900KF'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 5, 2
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-CPU-013-KF-BOX'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- Epson EcoTank L3250
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'Epson EcoTank L3250', 'A4 wireless ink tank all-in-one: print, scan, copy.', '{"brand": "Epson", "type": "Ink tank all-in-one", "wifi": true, "price_basis": "aggregator_listing"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Printers' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Inkjet Tank' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'Epson EcoTank L3250');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-PRN-001-STD', 'Standard', 50500, '{"price_source": "listing"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Epson EcoTank L3250'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 21, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-PRN-001-STD'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- Canon PIXMA G3410
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'Canon PIXMA G3410', 'A4 wireless ink tank all-in-one: print, scan, copy.', '{"brand": "Canon", "type": "Ink tank all-in-one", "wifi": true, "price_basis": "estimate"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Printers' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Inkjet Tank' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'Canon PIXMA G3410');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-PRN-002-STD', 'Standard', 44000, '{"price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Canon PIXMA G3410'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 40, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-PRN-002-STD'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- HP Laser 108a
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'HP Laser 108a', 'Mono laser single-function printer.', '{"brand": "HP", "type": "Mono laser", "functions": "Print", "price_basis": "aggregator_listing"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Printers' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Laser Printers' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'HP Laser 108a');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-PRN-003-STD', 'Standard', 32800, '{"price_source": "listing"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'HP Laser 108a'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 28, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-PRN-003-STD'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- Pantum P2200
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'Pantum P2200', 'Mono laser single-function printer.', '{"brand": "Pantum", "type": "Mono laser", "functions": "Print", "price_basis": "aggregator_listing"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Printers' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Laser Printers' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'Pantum P2200');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-PRN-004-STD', 'Standard', 30999, '{"price_source": "listing"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Pantum P2200'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 0, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-PRN-004-STD'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- HP LaserJet Pro 4003dn
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'HP LaserJet Pro 4003dn', 'Mono laser printer with automatic duplex and Ethernet.', '{"brand": "HP", "type": "Mono laser", "duplex": true, "price_basis": "aggregator_listing"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Printers' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Laser Printers' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'HP LaserJet Pro 4003dn');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-PRN-005-STD', 'Standard', 69499, '{"price_source": "listing"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'HP LaserJet Pro 4003dn'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 37, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-PRN-005-STD'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- HP Laser MFP 136w
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'HP Laser MFP 136w', 'Mono laser all-in-one with Wi-Fi.', '{"brand": "HP", "type": "Mono laser MFP", "wifi": true, "price_basis": "aggregator_listing"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Printers' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Multifunction Printers' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'HP Laser MFP 136w');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-PRN-006-STD', 'Standard', 50999, '{"price_source": "listing"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'HP Laser MFP 136w'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 36, 2
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-PRN-006-STD'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- HP LaserJet MFP M141
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'HP LaserJet MFP M141', 'Mono laser all-in-one. The w model adds Wi-Fi.', '{"brand": "HP", "type": "Mono laser MFP", "price_basis": "aggregator_listing"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Printers' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Multifunction Printers' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'HP LaserJet MFP M141');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-PRN-007-A', 'M141a (USB)', 38500, '{"model": "M141a", "wifi": false, "price_source": "listing"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'HP LaserJet MFP M141'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 5, 2
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-PRN-007-A'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-PRN-007-W', 'M141w (Wi-Fi)', 49990, '{"model": "M141w", "wifi": true, "price_source": "listing"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'HP LaserJet MFP M141'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 32, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-PRN-007-W'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- HP Laser MFP 139fnw
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'HP Laser MFP 139fnw', 'Mono laser all-in-one with fax, Ethernet and Wi-Fi.', '{"brand": "HP", "type": "Mono laser MFP", "fax": true, "wifi": true, "price_basis": "aggregator_listing"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Printers' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Multifunction Printers' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'HP Laser MFP 139fnw');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-PRN-008-STD', 'Standard', 62800, '{"price_source": "listing"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'HP Laser MFP 139fnw'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 25, 2
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-PRN-008-STD'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- HP Color LaserJet Pro 4203
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'HP Color LaserJet Pro 4203', 'Colour laser printer with automatic duplex.', '{"brand": "HP", "type": "Colour laser", "duplex": true, "price_basis": "mixed"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Printers' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Laser Printers' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'HP Color LaserJet Pro 4203');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-PRN-009-DN', '4203dn (Ethernet)', 123500, '{"model": "4203dn", "wifi": false, "price_source": "listing"}'::jsonb, 3
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'HP Color LaserJet Pro 4203'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 6, 2
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-PRN-009-DN'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-PRN-009-DW', '4203dw (Wi-Fi)', 132000, '{"model": "4203dw", "wifi": true, "price_source": "estimate"}'::jsonb, 3
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'HP Color LaserJet Pro 4203'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 10, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-PRN-009-DW'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- ASUS ProArt PA278QV
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'ASUS ProArt PA278QV', '27 inch 2K IPS professional display.', '{"brand": "ASUS", "panel": "IPS", "resolution": "2560x1440", "size_in": 27, "price_basis": "estimate"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Monitors' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Professional' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'ASUS ProArt PA278QV');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-MON-001-STD', '27 in 2K 75Hz', 62000, '{"size": "27 in", "refresh": "75Hz", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'ASUS ProArt PA278QV'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 30, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-MON-001-STD'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- ASUS TUF Gaming VG249Q3A
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'ASUS TUF Gaming VG249Q3A', '24 inch Full HD IPS gaming monitor.', '{"brand": "ASUS", "panel": "IPS", "resolution": "1920x1080", "size_in": 24, "price_basis": "estimate"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Monitors' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Gaming' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'ASUS TUF Gaming VG249Q3A');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-MON-002-180', '24 in FHD 180Hz', 38000, '{"size": "24 in", "refresh": "180Hz", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'ASUS TUF Gaming VG249Q3A'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 0, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-MON-002-180'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- Samsung Odyssey G3
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'Samsung Odyssey G3', 'Full HD gaming monitor, 144Hz.', '{"brand": "Samsung", "resolution": "1920x1080", "price_basis": "estimate"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Monitors' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Gaming' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'Samsung Odyssey G3');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-MON-003-24', '24 in', 42000, '{"size": "24 in", "refresh": "144Hz", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Samsung Odyssey G3'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 7, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-MON-003-24'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-MON-003-27', '27 in', 52000, '{"size": "27 in", "refresh": "144Hz", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Samsung Odyssey G3'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 26, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-MON-003-27'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- MSI MAG 274QRF-QD
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'MSI MAG 274QRF-QD', '27 inch 2K quantum dot gaming monitor.', '{"brand": "MSI", "resolution": "2560x1440", "size_in": 27, "price_basis": "estimate"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Monitors' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Gaming' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'MSI MAG 274QRF-QD');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-MON-004-165', '27 in 2K 165Hz', 70000, '{"size": "27 in", "refresh": "165Hz", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'MSI MAG 274QRF-QD'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 13, 1
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-MON-004-165'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- Dell S-Series 100Hz Monitor
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'Dell S-Series 100Hz Monitor', 'Full HD office monitor with 100Hz refresh.', '{"brand": "Dell", "resolution": "1920x1080", "refresh": "100Hz", "price_basis": "estimate"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Monitors' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Office' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'Dell S-Series 100Hz Monitor');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-MON-005-24', '24 in', 33000, '{"size": "24 in", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Dell S-Series 100Hz Monitor'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 16, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-MON-005-24'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-MON-005-27', '27 in', 45000, '{"size": "27 in", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Dell S-Series 100Hz Monitor'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 19, 1
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-MON-005-27'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- Kingston Fury Beast DDR5
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'Kingston Fury Beast DDR5', 'DDR5 desktop memory kit.', '{"brand": "Kingston", "type": "DDR5", "speed": "5600 MT/s", "price_basis": "estimate"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Memory and Storage' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'RAM' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'Kingston Fury Beast DDR5');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-MEM-001-16', '16GB (1x16GB)', 16500, '{"capacity": "16GB", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Kingston Fury Beast DDR5'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 35, 2
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-MEM-001-16'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-MEM-001-32', '32GB (2x16GB)', 32000, '{"capacity": "32GB", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Kingston Fury Beast DDR5'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 1, 1
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-MEM-001-32'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- Corsair Vengeance LPX DDR4
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'Corsair Vengeance LPX DDR4', 'DDR4 desktop memory.', '{"brand": "Corsair", "type": "DDR4", "price_basis": "estimate"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Memory and Storage' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'RAM' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'Corsair Vengeance LPX DDR4');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-MEM-002-16-3200', '16GB 3200 MT/s', 13500, '{"capacity": "16GB", "speed": "3200 MT/s", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Corsair Vengeance LPX DDR4'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 18, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-MEM-002-16-3200'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-MEM-002-16-3600', '16GB 3600 MT/s', 14500, '{"capacity": "16GB", "speed": "3600 MT/s", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Corsair Vengeance LPX DDR4'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 0, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-MEM-002-16-3600'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-MEM-002-32-3200', '32GB 3200 MT/s', 26000, '{"capacity": "32GB", "speed": "3200 MT/s", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Corsair Vengeance LPX DDR4'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 9, 1
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-MEM-002-32-3200'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- Samsung 990 EVO NVMe SSD
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'Samsung 990 EVO NVMe SSD', 'M.2 NVMe SSD.', '{"brand": "Samsung", "interface": "M.2 NVMe", "price_basis": "estimate"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Memory and Storage' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'SSD' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'Samsung 990 EVO NVMe SSD');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-MEM-003-500', '500GB', 17500, '{"capacity": "500GB", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Samsung 990 EVO NVMe SSD'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 18, 1
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-MEM-003-500'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-MEM-003-1T', '1TB', 27500, '{"capacity": "1TB", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Samsung 990 EVO NVMe SSD'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 7, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-MEM-003-1T'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-MEM-003-2T', '2TB', 49000, '{"capacity": "2TB", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Samsung 990 EVO NVMe SSD'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 19, 2
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-MEM-003-2T'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- WD Blue SN580 NVMe SSD
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'WD Blue SN580 NVMe SSD', 'M.2 NVMe SSD.', '{"brand": "Western Digital", "interface": "M.2 NVMe", "price_basis": "estimate"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Memory and Storage' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'SSD' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'WD Blue SN580 NVMe SSD');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-MEM-004-500', '500GB', 15000, '{"capacity": "500GB", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'WD Blue SN580 NVMe SSD'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 14, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-MEM-004-500'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-MEM-004-1T', '1TB', 24500, '{"capacity": "1TB", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'WD Blue SN580 NVMe SSD'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 17, 1
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-MEM-004-1T'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- Kingston NV3 NVMe SSD
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'Kingston NV3 NVMe SSD', 'M.2 NVMe SSD.', '{"brand": "Kingston", "interface": "M.2 NVMe", "price_basis": "estimate"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Memory and Storage' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'SSD' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'Kingston NV3 NVMe SSD');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-MEM-005-500', '500GB', 14500, '{"capacity": "500GB", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Kingston NV3 NVMe SSD'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 5, 1
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-MEM-005-500'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-MEM-005-1T', '1TB', 23000, '{"capacity": "1TB", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Kingston NV3 NVMe SSD'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 30, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-MEM-005-1T'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-MEM-005-2T', '2TB', 43000, '{"capacity": "2TB", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Kingston NV3 NVMe SSD'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 2, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-MEM-005-2T'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- Seagate BarraCuda 3.5 inch HDD
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'Seagate BarraCuda 3.5 inch HDD', 'Internal desktop hard drive.', '{"brand": "Seagate", "interface": "SATA", "rpm": 7200, "price_basis": "estimate"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Memory and Storage' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Hard Drives' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'Seagate BarraCuda 3.5 inch HDD');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-MEM-006-1T', '1TB', 12500, '{"capacity": "1TB", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Seagate BarraCuda 3.5 inch HDD'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 32, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-MEM-006-1T'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-MEM-006-2T', '2TB', 17500, '{"capacity": "2TB", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Seagate BarraCuda 3.5 inch HDD'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 26, 2
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-MEM-006-2T'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-MEM-006-4T', '4TB', 27500, '{"capacity": "4TB", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Seagate BarraCuda 3.5 inch HDD'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 13, 2
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-MEM-006-4T'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- DeepCool AK400
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'DeepCool AK400', 'Single tower CPU air cooler for Intel and AMD sockets.', '{"brand": "DeepCool", "type": "Air", "fan_mm": 120, "price_basis": "estimate"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Cooling' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Air Coolers' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'DeepCool AK400');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-COL-001-BLK', 'Black', 6500, '{"color": "Black", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'DeepCool AK400'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 23, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-COL-001-BLK'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-COL-001-WHT', 'White', 7000, '{"color": "White", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'DeepCool AK400'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 20, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-COL-001-WHT'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- Cooler Master Hyper 212
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'Cooler Master Hyper 212', 'Tower CPU air cooler.', '{"brand": "Cooler Master", "type": "Air", "fan_mm": 120, "price_basis": "estimate"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Cooling' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Air Coolers' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'Cooler Master Hyper 212');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-COL-002-BLK', 'Black', 6000, '{"edition": "Black", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Cooler Master Hyper 212'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 35, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-COL-002-BLK'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-COL-002-ARGB', 'ARGB', 7500, '{"edition": "ARGB", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Cooler Master Hyper 212'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 17, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-COL-002-ARGB'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- DeepCool LE520 240mm AIO
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'DeepCool LE520 240mm AIO', '240 mm all-in-one liquid CPU cooler.', '{"brand": "DeepCool", "type": "AIO liquid", "radiator_mm": 240, "price_basis": "estimate"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Cooling' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Liquid Coolers' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'DeepCool LE520 240mm AIO');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-COL-003-STD', '240mm', 14500, '{"radiator": "240mm", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'DeepCool LE520 240mm AIO'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 16, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-COL-003-STD'
ON CONFLICT (org_id, variant_id) DO NOTHING;

-- Arctic P12 PWM PST
INSERT INTO products (org_id, category_id, title, description, specifications)
SELECT o.org_id, c.category_id, 'Arctic P12 PWM PST', '120 mm PWM case fan.', '{"brand": "Arctic", "fan_mm": 120, "price_basis": "estimate"}'::jsonb
FROM organisations o
JOIN categories par ON par.org_id = o.org_id AND par.category_name = 'Cooling' AND par.parent_category_id IS NULL
JOIN categories c ON c.org_id = o.org_id AND c.category_name = 'Case Fans' AND c.parent_category_id = par.category_id
WHERE o.name = 'Sageant Demo Shop'
AND NOT EXISTS (SELECT 1 FROM products x WHERE x.org_id = o.org_id AND x.title = 'Arctic P12 PWM PST');
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-COL-004-1', 'Single fan', 1500, '{"pack": "1", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Arctic P12 PWM PST'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 40, 0
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-COL-004-1'
ON CONFLICT (org_id, variant_id) DO NOTHING;
INSERT INTO product_variants (org_id, product_id, sku, title, price, attributes, low_stock_threshold)
SELECT p.org_id, p.product_id, 'CZ-COL-004-5', '5 pack', 6500, '{"pack": "5", "price_source": "estimate"}'::jsonb, 5
FROM products p JOIN organisations o ON o.org_id = p.org_id WHERE o.name = 'Sageant Demo Shop' AND p.title = 'Arctic P12 PWM PST'
ON CONFLICT (org_id, sku) DO NOTHING;
INSERT INTO inventory_levels (org_id, variant_id, on_hand, reserved)
SELECT v.org_id, v.variant_id, 3, 2
FROM product_variants v JOIN organisations o ON o.org_id = v.org_id WHERE o.name = 'Sageant Demo Shop' AND v.sku = 'CZ-COL-004-5'
ON CONFLICT (org_id, variant_id) DO NOTHING;

COMMIT;

-- Quick check
SELECT c.category_name AS top_category, COUNT(DISTINCT p.product_id) AS products, COUNT(v.variant_id) AS variants
FROM products p
JOIN categories sub ON sub.org_id = p.org_id AND sub.category_id = p.category_id
JOIN categories c ON c.org_id = sub.org_id AND c.category_id = sub.parent_category_id
JOIN product_variants v ON v.org_id = p.org_id AND v.product_id = p.product_id
GROUP BY c.category_name ORDER BY c.category_name;
