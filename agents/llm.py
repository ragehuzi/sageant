"""The LLM behind the CrewAI agents and the intent router. Any OpenAI-compatible chat API works:
Hugging Face Inference Providers (router) or a local Ollama (http://localhost:11434/v1).
Without settings there is no crew: the workflows run their tools in order and keyword rules pick the intent."""
from functools import lru_cache

from crewai import LLM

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


def _make(**extra) -> LLM:
    return LLM(
        # "openai/" = the OpenAI-compatible chat API at base_url, not OpenAI itself
        model=f"openai/{settings.llm_model}",
        base_url=settings.llm_base_url,
        api_key=settings.llm_api_key or "none",  # a local Ollama needs no key, but the client wants one
        temperature=0,
        timeout=60,
        **extra,
    )


@lru_cache(maxsize=1)
def agent_llm() -> LLM:
    """The LLM the agents use to work through their tasks."""
    return _make()


@lru_cache(maxsize=1)
def router_llm() -> LLM:
    return _make(max_tokens=10)


def classify(text: str) -> str | None:
    """Returns one intent, or None when the model's answer can't be used."""
    answer = router_llm().call([{"role": "system", "content": SYSTEM}, {"role": "user", "content": text}])
    answer = str(answer).strip().lower()
    return next((i for i in INTENTS if i in answer), None)
