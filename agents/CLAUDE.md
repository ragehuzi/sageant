# Sageant agents: working rules for Claude Code

Folder: `D:\sageant\agents`. Last updated: 7 Dec 2026.

## 1. Purpose

This folder connects a Hugging Face LLM API to the Sageant backend API. The LLM decides which API to call; our code makes the call. Through the LLM the user can: create orders, get orders (with filters), and get products (with filters).

## 2. Folder access rules (strict)

- **Write only inside `D:\sageant\agents`.**
- **`D:\sageant` (parent) and everything outside `agents/` is read-only.** Never create, edit, delete or move files there. Never go outside `D:\sageant`.
- Never read, print or edit any `.env` file with real values. Never ask for passwords, keys or tokens in chat.
- Never run git commands. Give me the command; I run it.
- Do not run tests or call the live API unless I ask. Build/syntax check only. I test myself (Postman).

## 3. How to work with me

- **If anything is unclear, ask me with the interactive question tool** (selectable options, recommended first, plus free-text "Other"). Discuss before acting.
- **Never write code on a guess.** No assumed endpoint behaviour, field names, model names or library calls. If unsure, say so, read the source, or ask.
- **Write only the function/feature I asked for.** No extra helpers, layers, files or "nice to have" code.
- **Never overwrite or silently change existing files.** Before any edit to existing code (even inside `agents/`), ask permission first and say:
  1. what the current behaviour is,
  2. what it will change to,
  3. which lines / code parts change.
  Wait for my yes. New files I asked for are fine to create.
- Style: direct, plain language, short sentences. Simplest option that works. Short one-line comments in easy words.
- Answer only what I ask. No "next steps" unless asked.

## 4. Source of truth for the backend

- Endpoint reference: `D:\sageant\SageantWebApi\API.md` (read-only). Controllers are in `D:\sageant\SageantWebApi\Controllers\`. If API.md is unclear or seems wrong, read the controller code. If still unclear, ask me. Do not guess.
- Project context: `D:\sageant\claude_context.md`.
- Base path of every route: `/api/sageant`. Local: `https://localhost:7232` or `http://localhost:5131`. Azure: `https://sageant-api-gfeyeddhhsbcdvcr.eastasia-01.azurewebsites.net`. Base URL must come from config, not hardcoded.
- A token from Azure does not work locally, and the other way round.

## 5. Decisions so far

| Topic | Decision |
|---|---|
| Language | Python |
| Framework | **Simple for now** (plain Python, no agent framework). CrewAI later for tool calling. Do not add CrewAI/LangChain/LangGraph yet. |
| Hugging Face access | **Not decided.** Ask before choosing (Inference Providers vs `huggingface_hub`, model name, tool-calling support). |
| Backend auth | A **separate dedicated team-member user** for the agent (user token via `POST /users/login`, needs `orgId`, email, password). I will give the email and password later. Until then, do not write login code with made-up credentials; credentials come from environment variables only. |
| Agent rule | The agent acts only through the backend API. It never touches the database. |

## 6. Allow-listed API tools (only these)

The LLM may only use tools that wrap these endpoints. Anything else needs my approval first.

| Tool | Endpoint | Notes |
|---|---|---|
| List orders | `GET /orders` (#42) | Filters: `orderStatus`, `paymentStatus`, `customerId`, `page`, `pageSize` (1 to 50). Newest first. |
| Get one order | `GET /orders/{id}` (#43) | Includes customer and items. |
| Create order | `POST /orders` (#44) | Body: `items` (required), optional `customerId`, `paymentMethod`, `shippingTotal`, `shippingAddress`, `note`, etc. Totals are calculated by the server. |
| List products | `GET /products` (#31) | Filters: `search`, `categoryId`, `status`, `sku`, `minPrice`, `maxPrice`, `inStock`, `outOfStock`, `page`, `pageSize`, `sortBy`, `sortDir`. |

Not allowed for now: order update/delete, order items endpoints, any product/category/user/role/organisation write, Shopify integration endpoints.

## 7. API facts the tools must respect

(From API.md. Re-check there if in doubt.)

- Header on every call: `Authorization: Bearer <token>`. Token lasts 24 hours, no refresh: log in again on `401`.
- A user token can call `/products` GET and all `/orders` endpoints. Every query is limited to the org in the token.
- JSON field names are camelCase. Dates are UTC ISO 8601.
- Order words (case-insensitive on input): `orderStatus` = PENDING, CONFIRMED, SHORTAGE, CANCELLED, COMPLETED. `paymentStatus` = UNPAID, PARTIAL, PAID, REFUNDED. `paymentMethod` = COD, CARD, BANK_TRANSFER, WALLET.
- Product `status` = ACTIVE (default), DRAFT, ARCHIVED.
- Order items: `quantity` required (1 or more). With `variantId`, `sku`, `title`, `unitPrice` are copied from the variant. Without `variantId`, `title` and `unitPrice` are required.
- Orders do not change stock.
- No customers endpoint exists. `customerId` must already exist in the org. Do not invent customer lookup; ask me.
- Errors: `400` (validation `errors` object, or `{ "message" }`), `401`, `403`, `404`, `409`. Show the real message to the LLM/user; do not hide it.

## 8. Safety rules for LLM-driven calls

- **Creating an order is a write action.** The LLM must not create an order without all required data from the user. Missing data means ask the user, not fill in a guess.
- Validate tool arguments in code against the rules above before calling the API. The LLM is not trusted to send valid data.
- Business rules stay in plain code, not in the prompt.
- Log every tool call (tool name, arguments, status code). Mask secrets, tokens and phone numbers in logs.
- Secrets (Hugging Face token, agent email/password) only in environment variables / a git-ignored `.env`. Never in code, logs or chat. A `.env.example` with fake values is fine (ask first).

## 9. Open items

1. Choose how to call Hugging Face and which model (discuss with me).
2. Agent user: I create it and give email/password later.
3. Project layout (files, dependencies, how the user talks to the agent: CLI or HTTP). Ask before creating.
4. Customer lookup for orders (no API for it yet).
5. Later: move tool calling to CrewAI.
