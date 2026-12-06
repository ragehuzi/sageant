"""Order Agent: loads new orders from Shopify and keeps their tags up to date."""
from crewai import Agent

from workflow import SHORTAGE_TAG, StateTool

NAME = "order"


class LoadNewOrders(StateTool):
    name: str = "load_new_orders"
    description: str = "Pull new orders from Shopify into Sageant. Takes no input. Returns how many were added."

    def act(self):
        return self.state.call(NAME, self.name, "POST", "/api/sageant/orders/sync", {})


class TagShortOrders(StateTool):
    name: str = "tag_short_orders"
    description: str = (
        f"Tag every order that check_stock found short as '{SHORTAGE_TAG}', in Sageant and Shopify. "
        "Takes no input. Use it only after check_stock."
    )

    def done(self) -> bool:
        # nothing to tag is also done
        return super().done() or ("check_stock" in self.state.results and not self.state.short_ids())

    def act(self):
        if "check_stock" not in self.state.results:
            return {"message": "Stock has not been checked yet; nothing tagged."}
        ids = self.state.short_ids()
        if not ids:
            return {"message": "No short orders; nothing to tag.", "taggedCount": 0}
        return self.state.call(NAME, self.name, "POST", "/api/sageant/orders/tag", {"orderIds": ids, "tag": SHORTAGE_TAG})


class GetOrder(StateTool):
    name: str = "get_order"
    description: str = "Look up the order the person asked about (its number is already known). Takes no input."

    def act(self):
        number = (self.state.order_number or "").lstrip("#")
        return self.state.call(NAME, self.name, "GET", f"/api/sageant/orders/by-number/{number}")


def make_agent(llm, tools: list[StateTool]) -> Agent:
    return Agent(
        role="Order Agent",
        goal="Load new orders from Shopify and mark the ones that need attention.",
        backstory="You look after a small online shop's orders. You only act through your tools and never invent order data.",
        tools=tools,
        llm=llm,
        allow_delegation=False,
        max_iter=4,
        verbose=False,
    )
