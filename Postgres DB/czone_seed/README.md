# Czone-style demo catalogue (50 products)

Loads 50 products with 87 variants into PostgreSQL, using the Sageant Draft 3 schema.

## Run it

Windows:   run_seed.bat sageant postgres
Mac/Linux: ./run_seed.sh sageant postgres

Arguments: database name, user, host (default localhost), port (default 5432).
You need `psql` in PATH. The script creates the database and the tables if they are missing,
then loads the products. Running it again does nothing new (existing rows are skipped).

If your tables already exist (for example from EF Core migrations), the schema step is skipped.
If your column names differ from Draft 3, edit 02_seed_products.sql first.

## What you get

- Shop: "Sageant Demo Shop" (change the name at the top of 02_seed_products.sql)
- 6 top categories, 18 sub-categories: Laptops, Processors, Printers, Monitors, Memory and Storage, Cooling
- 50 products: 13 laptops, 13 processors, 9 printers, 5 monitors, 6 memory/storage, 4 cooling
- 87 variants, for example RAM/SSD size and colour on laptops, Box/Tray on CPUs, model letters on printers
- Starting stock for every variant: 10 are at zero and 14 are at or below their low-stock threshold,
  so the Inventory Agent has shortages to find

## Prices: read this

Czone's site could not be read directly from here. Product names come from Pakistani retailer
listings. Prices are demo data:
- `price_source = listing` means the price was seen on a price-comparison listing in Nov 2026
  (not checked on czone.com.pk).
- `price_source = estimate` means a rough guess. Replace before showing real numbers.
Prices in Pakistan change daily. Check czone.com.pk if the exact price matters.

Product images are not included (product_images needs real files in storage).
