"""Optional LLM, used only to pick the intent. Any OpenAI-compatible chat API works:
Hugging Face Inference Providers (router) or a local Ollama. Without settings the rules are used."""
import httpx

from config import settings

INTENTS = ("check_orders", "stock_report", "order_status", "unknown")

SYSTEM = (
    "You route requests for a small online shop's back office. "
    "check_orders = load new orders, check stock, find shortages, notify customers. "
    "stock_report = questions about stock levels, low stock or shortages. "
    "order_status = the status of one order, usually given by number like #1005. "
    "unknown = anything else. Reply with exactly one of: " + ", ".join(INTENTS) + "."
)


def enabled() -> bool:
    return bool(settings.llm_base_url and settings.llm_model)


def classify(text: str) -> str | None:
    """Returns one intent, or None when the model's answer can't be used."""
    headers = {"Authorization": f"Bearer {settings.llm_api_key}"} if settings.llm_api_key else {}
    res = httpx.post(
        f"{settings.llm_base_url}/chat/completions",
        headers=headers,
        json={
            "model": settings.llm_model,
            "messages": [{"role": "system", "content": SYSTEM}, {"role": "user", "content": text}],
            "temperature": 0,
            "max_tokens": 10,
        },
        timeout=20,
    )
    res.raise_for_status()
    answer = res.json()["choices"][0]["message"]["content"].strip().lower()
    return next((i for i in INTENTS if i in answer), None)
