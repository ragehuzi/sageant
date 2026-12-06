# Sageant agents

Supervisor + Order, Inventory and Notification agents, built with [CrewAI](https://docs.crewai.com). They act **only** through the Sageant API,
using the signed-in person's own token, so an agent can never do more than that person's role allows.
Every tool call is logged as a step of an agent run (the API masks phone numbers and secrets).

| File | What it is |
|---|---|
| `app.py` | Web service: `POST /agents/run`, `GET /agents/health` |
| `supervisor.py` | Picks the intent and kicks off a CrewAI `Crew` (sequential tasks) for it (3 intents for FYP-I) |
| `order_agent.py` | CrewAI agent + tools: `load_new_orders`, `tag_short_orders`, `get_order` |
| `inventory_agent.py` | CrewAI agent + tools: `check_stock`, `list_shortages`, `list_products` |
| `notification_agent.py` | CrewAI agent + tool: `draft_delay_notices` (drafts only; staff approve before sending) |
| `workflow.py` | Run state shared by the tools of one run, and the `StateTool` base class (a CrewAI `BaseTool`) |
| `api_client.py` | Calls the API and logs each call as a run step |
| `llm.py` | The CrewAI `LLM` for the agents and the intent router; keyword rules are used when it is off |

### How the crew is kept safe

- Tools take **no input from the model**. The orders to tag or notify come from `check_stock`'s result,
  and the order number comes from the request text, so a model can't act on the wrong orders.
- Each tool runs **at most once** per run (no double tags, no duplicate drafts).
- After the crew, the supervisor runs any step the agents skipped, in order (`engine: crewai+fallback`).
- The summary is written from the tool results, not from the model's text.
- Without an LLM there is no crew: the same tools run in order (`engine: rules`).

## Intents

| Intent | Example | What happens |
|---|---|---|
| `check_orders` | "We received new orders. Check stock and notify customers." | load new orders → check stock → tag short orders `stock-shortage` → draft WhatsApp delay notices → run waits for approval |
| `stock_report` | "Which products are low on stock?" | lists low / out of stock products and shortages |
| `order_status` | "Status of order #1005" | looks up one order |

## Data

Orders, stock, messages and runs are **sample data kept in the API's memory** (no database tables yet).
They reset when the API restarts. Shopify and WhatsApp run in **sample mode**: nothing is sent outside.

## Run it locally

1. Start the API (`https` profile, `https://localhost:7232`).
2. In a terminal in this folder:
   ```
   python -m venv .venv
   .venv\Scripts\activate
   pip install -r requirements.txt
   copy .env.example .env
   uvicorn app:app --port 8000
   ```
3. Start the frontend (`npm run dev` in `SageantFrontend`). Vite forwards `/agents` to port 8000.
4. Sign in, open the Dashboard and use "Ask Sageant".

## Optional LLM (open source)

Set `LLM_BASE_URL`, `LLM_MODEL` and `LLM_API_KEY` in `.env` (examples in `.env.example`).
Any OpenAI-compatible chat API works, for example Hugging Face Inference Providers with an open model
such as Llama or Qwen, or a local Ollama. The LLM picks the intent and drives the CrewAI agents through
their tasks; stock maths, approvals and message text stay in the API. If the LLM fails, the keyword rules
pick the intent and the supervisor finishes the workflow. Pick a model that supports tool calling
(Llama 3.1+, Qwen 2.5+). CrewAI telemetry is switched off in `config.py`.
