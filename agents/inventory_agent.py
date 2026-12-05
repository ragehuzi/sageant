"""Inventory Agent: checks stock for orders and reports shortages. The stock maths lives in the API."""
from api_client import Run


class InventoryAgent:
    name = "inventory"
    role = "Inventory Agent"
    goal = "Reserve stock for orders that can be filled and find the ones that are short."

    def __init__(self, run: Run):
        self.run = run

    # tool: check stock for every new or short order (oldest first, all-or-nothing per order)
    def check_stock(self, order_ids: list[int] | None = None) -> dict:
        return self.run.tool(self.name, "check_stock", "POST", "/api/sageant/inventory/check", {"orderIds": order_ids or []})

    # tool: missing units across short orders, by SKU
    def shortages(self) -> list:
        return self.run.tool(self.name, "list_shortages", "GET", "/api/sageant/inventory/shortages")

    # tool: every product with on hand, reserved, available and stock status
    def products(self) -> list:
        return self.run.tool(self.name, "list_products", "GET", "/api/sageant/inventory/products")
