"""Supervisor: picks the intent for a request and hands the work to a CrewAI crew of the right agents.

The crew's agents decide how to work through their tasks with their tools. Afterwards the supervisor
runs any step they skipped (each tool runs at most once), and writes the summary from the tool results,
not from the model's text, so the numbers shown to staff are always the API's own."""
import re

from crewai import Crew, Process, Task

import config  # noqa: F401 - sets the CrewAI telemetry switches before the crew is used
import inventory_agent
import llm
import notification_agent
import order_agent
from api_client import Run, SageantApi, ToolError
from workflow import SHORTAGE_TAG, RunState, StateTool, run_missing

ORDER_NUMBER = re.compile(r"#\s?(\d{3,6})\b|\border\s+(?:no\.?\s*|number\s*)?(\d{3,6})\b", re.IGNORECASE)
ACTION_WORDS = ("new", "check", "received", "process", "notify", "shortages")
STOCK_WORDS = ("stock", "inventory", "restock", "shortage", "low on")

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
    state = RunState(run, order_number(text))

    try:
        if intent == "check_orders":
            status, summary, details = check_orders(state)
        elif intent == "stock_report":
            status, summary, details = stock_report(state)
        elif intent == "order_status":
            status, summary, details = order_status(state)
        else:
            status, summary, details = "done", HELP, {}
    except ToolError as err:
        if err.status == 401:
            raise
        status, summary, details = "failed", f"Stopped: {err}", {}

    run.finish(status, summary, intent)
    return {
        "runId": run.id,
        "intent": intent,
        "chosenBy": how,
        "engine": state.engine,
        "status": status,
        "summary": summary,
        "details": details,
    }


def run_crew(state: RunState, tools: list[StateTool], agents: list, tasks: list[Task]):
    """Kicks off the crew when an LLM is set, then runs whatever step is still missing, in order."""
    engine = "rules"
    if llm.enabled():
        engine = "crewai"
        try:
            result = Crew(agents=agents, tasks=tasks, process=Process.sequential, verbose=False).kickoff()
            state.run.note("supervisor", "crew_result", {"tasks": len(tasks)}, {"text": str(result)[:1000]})
        except Exception as err:  # noqa: BLE001 - a model problem must not lose the work
            if state.error:
                raise state.error from err
            state.run.note("supervisor", "crew_failed", {"tasks": len(tasks)}, {"error": err.__class__.__name__})
            engine = "crewai+fallback"
    if any(not t.done() for t in tools) and engine == "crewai":
        engine = "crewai+fallback"
    state.engine = engine
    run_missing(tools)


# ---------- the three FYP-I workflows ----------


def check_orders(state: RunState):
    """New orders -> stock check -> tag shortages -> draft customer notices (wait for approval)."""
    load, check = order_agent.LoadNewOrders(state), inventory_agent.CheckStock(state)
    tag, draft = order_agent.TagShortOrders(state), notification_agent.DraftDelayNotices(state)
    tools = [load, check, tag, draft]

    if llm.enabled():
        model = llm.agent_llm()
        orders_a = order_agent.make_agent(model, [load, tag])
        stock_a = inventory_agent.make_agent(model, [check])
        notify_a = notification_agent.make_agent(model, [draft])
        tasks = [
            Task(description="Load the new orders from Shopify with load_new_orders.",
                 expected_output="How many new orders were added.", agent=orders_a, tools=[load]),
            Task(description="Check stock for the new orders with check_stock.",
                 expected_output="How many orders are ready and how many are short.", agent=stock_a, tools=[check]),
            Task(description=f"Tag the short orders as '{SHORTAGE_TAG}' with tag_short_orders.",
                 expected_output="How many orders were tagged.", agent=orders_a, tools=[tag]),
            Task(description="Draft WhatsApp delay notices for the short orders with draft_delay_notices.",
                 expected_output="How many drafts wait for approval and which orders were skipped.",
                 agent=notify_a, tools=[draft]),
        ]
        run_crew(state, tools, [orders_a, stock_a, notify_a], tasks)
    else:
        run_crew(state, tools, [], [])

    synced, checked = state.results["load_new_orders"], state.results["check_stock"]
    short_ids = state.short_ids()
    drafts = state.results.get("draft_delay_notices") or {"draftedCount": 0, "skipped": []}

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

    status = "waiting" if drafted else "done"
    details = {
        "addedCount": synced["addedCount"],
        "readyCount": checked["readyCount"],
        "shortCount": checked["shortCount"],
        "draftedCount": drafted,
        "skipped": drafts["skipped"],
    }
    return status, " ".join(parts), details


def stock_report(state: RunState):
    products_t, shortages_t = inventory_agent.ListProducts(state), inventory_agent.ListShortages(state)
    tools = [products_t, shortages_t]

    if llm.enabled():
        stock_a = inventory_agent.make_agent(llm.agent_llm(), tools)
        tasks = [
            Task(description="List every product and its stock status with list_products.",
                 expected_output="Which products are low or out of stock.", agent=stock_a, tools=[products_t]),
            Task(description="List the units missing across short orders with list_shortages.",
                 expected_output="The missing units by SKU.", agent=stock_a, tools=[shortages_t]),
        ]
        run_crew(state, tools, [stock_a], tasks)
    else:
        run_crew(state, tools, [], [])

    products, shortages = state.results["list_products"], state.results["list_shortages"]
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
    return "done", " ".join(parts), {"low": low, "out": out, "shortages": shortages}


def order_status(state: RunState):
    if not state.order_number:
        return "done", "Which order? Give its number, for example #1005.", {}
    get = order_agent.GetOrder(state)

    if llm.enabled():
        orders_a = order_agent.make_agent(llm.agent_llm(), [get])
        task = Task(description=f"Look up order #{state.order_number} with get_order.",
                    expected_output="The order's status and anything missing from it.", agent=orders_a, tools=[get])
        run_crew(state, [get], [orders_a], [task])
    else:
        run_crew(state, [get], [], [])

    order = state.results["get_order"]
    name = (order.get("customer") or {}).get("fullName") or "no customer"
    parts = [f"Order {order['orderNumber']} for {name} is {order['status']}."]
    missing = [f"{i['name']} ({i['shortQty']} missing)" for i in order["items"] if i["shortQty"] > 0]
    if order["status"] == "short" and missing:
        parts.append("Short: " + ", ".join(missing) + ".")
    if order["messages"]:
        latest = order["messages"][0]
        parts.append(f"Latest customer message: {latest['status']}.")
    return "done", " ".join(parts), {"order": order}
