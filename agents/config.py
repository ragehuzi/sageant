"""Settings for the agent service, read from agents/.env (never commit .env)."""
import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).with_name(".env"))

# CrewAI sends anonymous usage telemetry by default; keep run data on this machine
os.environ.setdefault("CREWAI_DISABLE_TELEMETRY", "true")
os.environ.setdefault("OTEL_SDK_DISABLED", "true")


class Settings:
    # the Sageant .NET API; agents act only through it, never the database
    api_url = os.getenv("SAGEANT_API_URL", "https://localhost:7232").rstrip("/")
    # false only for the local dev certificate, which is self-signed
    verify_tls = os.getenv("SAGEANT_API_VERIFY_TLS", "true").lower() != "false"

    # optional LLM: any OpenAI-compatible chat API (Hugging Face router, local Ollama, ...)
    llm_base_url = os.getenv("LLM_BASE_URL", "").rstrip("/")
    llm_model = os.getenv("LLM_MODEL", "")
    llm_api_key = os.getenv("LLM_API_KEY", "")


settings = Settings()
