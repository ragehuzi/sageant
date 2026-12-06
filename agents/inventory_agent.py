"""Inventory Agent: checks stock for orders and reports shortages. The stock maths lives in the API."""
from crewai import Agent

from workflow import StateTool

NAME = "inventory"


class CheckStock(StateTool):
    name: str = "check_stock"
    description: str = (
        "Check stock for every new or short order (oldest first, all-or-nothing per order) and reserve it. "
        "Takes no input. Returns how many orders are ready and how many are short."
    )

    def act(self):
        return self.state.call(NAME, self.name, "POST", "/api/sageant/inventory/check", {"orderIds": []})


class ListShortages(StateTool):
    name: str = "list_shortages"
    description: str = "List the missing units across short orders, by SKU. Takes no input."

    def act(self):
        return self.state.call(NAME, self.name, "GET", "/api/sageant/inventory/shortages")


class ListProducts(StateTool):
    name: str = "list_products"
    description: str = "List every product with on hand, reserved, available and stock status. Takes no input."

    def act(self):
        return self.state.call(NAME, self.name, "GET", "/api/sageant/inventory/products")


def make_agent(llm, tools: list[StateTool]) -> Agent:
    return Agent(
        role="Inventory Agent",
        goal="Reserve stock for orders that can be filled and find the ones that are short.",
        backstory="You manage the shop's stock. Stock numbers come only from your tools; you never estimate them.",
        tools=tools,
        llm=llm,
        allow_delegation=False,
        max_iter=4,
        verbose=False,
    )
