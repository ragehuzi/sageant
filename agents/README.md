# Sageant agents

Supervisor + Order, Inventory and Notification agents. They act **only** through the Sageant API,
using the signed-in person's own token, so an agent can never do more than that person's role allows.
Every tool call is logged as a step of an agent run (the API masks phone numbers and secrets).

| File | What it is |
|---|---|
| `app.py` | Web service: `POST /agents/run`, `GET /agents/health` |
| `supervisor.py` | Picks the intent and runs the workflow (3 intents for FYP-I) |
| `order_agent.py` | Tools: `load_new_orders`, `tag_orders`, `get_order` |
| `inventory_agent.py` | Tools: `check_stock`, `list_shortages`, `list_products` |
| `notification_agent.py` | Tool: `draft_delay_notices` (drafts only; staff approve before sending) |
| `api_client.py` | Calls the API and logs each call as a run step |
| `llm.py` | Optional LLM that picks the intent; keyword rules are used when it is off |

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
such as Llama or Qwen, or a local Ollama. The LLM only chooses the intent; stock maths, approvals and
message text stay plain code. If the LLM fails, the keyword rules are used.
