import os
from pathlib import Path

from dotenv import load_dotenv

# Load agents/.env (real values stay there, never in code)
load_dotenv(Path(__file__).parent / ".env")


def _need(name):
    # Stop early with a clear message if a setting is missing
    value = os.getenv(name)
    if not value:
        raise RuntimeError(f"Missing setting {name} in agents/.env")
    return value


HF_MODEL = _need("HF_MODEL")

# Which provider runs the model: "auto" (via Hugging Face, needs HF credits) or e.g. "groq"
HF_PROVIDER = os.getenv("HF_PROVIDER", "auto")

# Key for that provider: the provider's own key (e.g. Groq) is billed by the provider, not HF.
# Falls back to HF_TOKEN (an hf_ token) when not set.
LLM_API_KEY = os.getenv("LLM_API_KEY") or _need("HF_TOKEN")

# Optional: an OpenAI-style address called directly (e.g. https://api.groq.com/openai/v1).
# When set, HF_PROVIDER is not used and HF_MODEL is that provider's own model name.
LLM_BASE_URL = os.getenv("LLM_BASE_URL") or None

# Longest reply per LLM call, in tokens (keeps under free-tier per-minute limits)
LLM_MAX_TOKENS = int(os.getenv("LLM_MAX_TOKENS", "700"))
SAGEANT_BASE_URL = _need("SAGEANT_BASE_URL").rstrip("/")

# false only for the local .NET dev certificate
SAGEANT_VERIFY_SSL = os.getenv("SAGEANT_VERIFY_SSL", "true").lower() != "false"

# Where server.py listens: 127.0.0.1 locally, 0.0.0.0 on a host
AGENT_HOST = os.getenv("AGENT_HOST", "127.0.0.1")
# Hosts usually give the port in PORT
AGENT_PORT = int(os.getenv("PORT") or os.getenv("AGENT_PORT") or "8001")

# Sites allowed to call the agent from the browser (comma separated), e.g. the Vercel domain
AGENT_ALLOWED_ORIGINS = [o.strip().rstrip("/") for o in os.getenv("AGENT_ALLOWED_ORIGINS", "").split(",") if o.strip()]
