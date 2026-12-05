"""Supervisor: picks the intent for a request and hands the work to the right agents, in order."""
import re

import llm
from api_client import Run, SageantApi, ToolError
from inventory_agent import InventoryAgent
from notification_agent import NotificationAgent
from order_agent import OrderAgent

ORDER_NUMBER = re.compile(r"#\s?(\d{3,6})\b|\border\s+(?:no\.?\s*|number\s*)?(\d{3,6})\b", re.IGNORECASE)
ACTION_WORDS = ("new", "check", "received", "process", "notify", "shortages")
STOCK_WORDS = ("stock", "inventory", "restock", "shortage", "low on")
SHORTAGE_TAG = "stock-shortage"

HELP = (
    "I can check new orders and notify customers about shortages, report stock, or look up one order. "
    "Try: \"Check the new orders\", \"Which products are low on stock?\" or \"Status of order #1005\"."
)


def order_number(text: str) -> str | None:
    match = ORDER_NUMBER.search(text)
    return (match.group(1) or match.group(2)) if match else None


def route_by_rules(text: str) -> str:
    """Simple keyword rules; also the fallback when the LLM is off or fails."""
    lower = text.lower()
    if order_number(text) and ("status" in lower or "where" in lower or "order" in lower):
        return "order_status"
    if "order" in lower and any(word in lower for word in ACTION_WORDS):
        return "check_orders"
    if any(word in lower for word in STOCK_WORDS):
        return "stock_report"
    if "order" in lower:
        return "check_orders"
    return "unknown"


def route(text: str) -> tuple[str, str]:
    """Returns (intent, how it was chosen)."""
    if llm.enabled():
        try:
            intent = llm.classify(text)
            if intent == "order_status" and not order_number(text):
                intent = None  # the model guessed a lookup without a number; let the rules decide
            if intent:
                return intent, "llm"
        except Exception:  # noqa: BLE001 - any LLM problem falls back to the rules
            pass
    return route_by_rules(text), "rules"


def handle(api: SageantApi, text: str) -> dict:
    """Runs one request end to end. Raises ToolError(401) when the session has ended."""
    run = Run(api, text)
    intent, how = route(text)
    run.note("supervisor", "route_request", {"request": text}, {"intent": intent, "chosenBy": how})

    try:
        if intent == "check_orders":
            status, summary, details = check_orders(run)
        elif intent == "stock_report":
            status, summary, details = stock_report(run)
        elif intent == "order_status":
            status, summary, details = order_status(run, order_number(text))
        else:
            status, summary, details = "done", HELP, {}
    except ToolError as err:
        if err.status == 401:
            raise
        status, summary, details = "failed", f"Stopped: {err}", {}

    run.finish(status, summary, intent)
    return {"runId": run.id, "intent": intent, "chosenBy": how, "status": status, "summary": summary, "details": details}


# ---------- the three FYP-I workflows ----------


def check_orders(run: Run):
    """New orders -> stock check -> tag shortages -> draft customer notices (wait for approval)."""
    orders, inventory, notify = OrderAgent(run), InventoryAgent(run), NotificationAgent(run)

    synced = orders.load_new_orders()
    checked = inventory.check_stock()
    short_ids = [o["orderId"] for o in checked["orders"] if o["status"] == "short"]

    drafts = {"draftedCount": 0, "skipped": []}
    if short_ids:
        orders.tag_orders(short_ids, SHORTAGE_TAG)
        drafts = notify.draft_delay_notices(short_ids)

    parts = [
        f"Loaded {synced['addedCount']} new orders.",
        f"Checked {checked['checkedCount']}: {checked['readyCount']} ready, {checked['shortCount']} short.",
    ]
    if short_ids:
        parts.append(f"Tagged {len(short_ids)} as {SHORTAGE_TAG}.")
    drafted, skipped = drafts["draftedCount"], len(drafts["skipped"])
    if drafted:
        parts.append("1 customer message is" if drafted == 1 else f"{drafted} customer messages are")
        parts[-1] += " waiting for your approval."
    if skipped:
        parts.append(("1 order got" if skipped == 1 else f"{skipped} orders got") + " no message (see the run for why).")

    status = "waiting" if drafts["draftedCount"] else "done"
    details = {
        "addedCount": synced["addedCount"],
        "readyCount": checked["readyCount"],
        "shortCount": checked["shortCount"],
        "draftedCount": drafts["draftedCount"],
        "skipped": drafts["skipped"],
    }
    return status, " ".join(parts), details


def stock_report(run: Run):
    inventory = InventoryAgent(run)
    products = inventory.products()
    shortages = inventory.shortages()

    low = [p for p in products if p["stockStatus"] == "low"]
    out = [p for p in products if p["stockStatus"] == "out"]
    def count(n: int) -> str:
        return "1 product is" if n == 1 else f"{n} products are"

    parts = [f"{count(len(low))} low and {count(len(out))} out of stock."]
    if out:
        parts.append("Out: " + ", ".join(p["name"] for p in out) + ".")
    if shortages:
        units = sum(s["unitsShort"] for s in shortages)
        orders = sum(s["ordersAffected"] for s in shortages)
        parts.append(f"Short orders need {units} more units ({orders} order lines).")
    details = {"low": low, "out": out, "shortages": shortages}
    return "done", " ".join(parts), details


def order_status(run: Run, number: str | None):
    if not number:
        return "done", "Which order? Give its number, for example #1005.", {}
    order = OrderAgent(run).get_order(number)

    name = (order.get("customer") or {}).get("fullName") or "no customer"
    parts = [f"Order {order['orderNumber']} for {name} is {order['status']}."]
    missing = [f"{i['name']} ({i['shortQty']} missing)" for i in order["items"] if i["shortQty"] > 0]
    if order["status"] == "short" and missing:
        parts.append("Short: " + ", ".join(missing) + ".")
    if order["messages"]:
        latest = order["messages"][0]
        parts.append(f"Latest customer message: {latest['status']}.")
    return "done", " ".join(parts), {"order": order}
