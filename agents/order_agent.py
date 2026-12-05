"""Order Agent: loads new orders from Shopify and keeps their tags up to date."""
from api_client import Run


class OrderAgent:
    name = "order"
    role = "Order Agent"
    goal = "Load new orders from Shopify and mark the ones that need attention."

    def __init__(self, run: Run):
        self.run = run

    # tool: pull new orders from Shopify into Sageant (sample mode makes 3)
    def load_new_orders(self) -> dict:
        return self.run.tool(self.name, "load_new_orders", "POST", "/api/sageant/orders/sync", {})

    # tool: add a tag to orders in Sageant and Shopify
    def tag_orders(self, order_ids: list[int], tag: str) -> dict:
        return self.run.tool(self.name, "tag_orders", "POST", "/api/sageant/orders/tag", {"orderIds": order_ids, "tag": tag})

    # tool: look up one order by its number, e.g. 1005 or #1005
    def get_order(self, number: str) -> dict:
        return self.run.tool(self.name, "get_order", "GET", f"/api/sageant/orders/by-number/{number.lstrip('#')}")
