import json

from huggingface_hub import InferenceClient

import config
from tools import TOOLS, run_tool

# Most LLM <-> tool rounds for one user message
MAX_STEPS = 6

SYSTEM_PROMPT = (
    "You are the Sageant assistant for one online shop. "
    "You can list orders, get one order, create an order and list products, only through the tools. "
    "Never invent order ids, variant ids, customer ids, prices or stock: get them from the tools or the user. "
    "Before creating an order you must know every item and its quantity. If anything is missing, ask the user; never guess. "
    "To order a product, first find its variantId with list_products. "
    "There is no customer lookup: use a customerId only if the user gives it, otherwise it is a guest order. "
    "If a tool returns an error, tell the user the real message. Keep replies short."
)

if config.LLM_BASE_URL:
    # Call the provider's address directly (e.g. Groq); the model name goes in each request
    _client = InferenceClient(base_url=config.LLM_BASE_URL, api_key=config.LLM_API_KEY)
    _model = config.HF_MODEL
else:
    # Hugging Face model id, run by HF_PROVIDER
    _client = InferenceClient(model=config.HF_MODEL, provider=config.HF_PROVIDER, api_key=config.LLM_API_KEY)
    _model = None


def ask(messages, token):
    # messages = chat so far from the UI: [{"role": "user"|"assistant", "content": "..."}]
    # token = the signed-in person's Sageant token; every API call is made as them
    chat = [{"role": "system", "content": SYSTEM_PROMPT}] + list(messages)

    for _ in range(MAX_STEPS):
        out = _client.chat_completion(
            chat, model=_model, tools=TOOLS, tool_choice="auto", max_tokens=config.LLM_MAX_TOKENS
        )
        msg = out.choices[0].message

        # No tool call means this is the final answer
        if not msg.tool_calls:
            return msg.content or ""

        # Keep the LLM's tool request in the chat, then add each tool result
        chat.append({
            "role": "assistant",
            "content": msg.content or "",
            "tool_calls": [
                {"id": c.id, "type": "function",
                 "function": {"name": c.function.name, "arguments": _args_text(c.function.arguments)}}
                for c in msg.tool_calls
            ],
        })
        for c in msg.tool_calls:
            chat.append({
                "role": "tool",
                "tool_call_id": c.id,
                "content": run_tool(c.function.name, _args_text(c.function.arguments), token),
            })

    return "Sorry, I could not finish this request. Please try again with more detail."


def _args_text(arguments):
    # Some providers send arguments as an object, others as JSON text
    return arguments if isinstance(arguments, str) else json.dumps(arguments)
