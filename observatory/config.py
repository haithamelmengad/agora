import os

OPENROUTER_API_KEY = os.environ.get("OPENROUTER_API_KEY", "")
OPENROUTER_BASE = "https://openrouter.ai/api/v1"

MODELS = [
    "anthropic/claude-sonnet-4.5",
    "openai/gpt-4o",
    "google/gemini-2.5-flash",
    "x-ai/grok-3",
]

MODEL_SHORT = {
    "anthropic/claude-sonnet-4.5": "claude",
    "openai/gpt-4o": "gpt4o",
    "google/gemini-2.5-flash": "gemini",
    "x-ai/grok-3": "grok",
}

CONCURRENCY_PER_MODEL = 3
MAX_RETRIES = 3
REQUEST_TIMEOUT = 60.0
MAX_TOKENS = 2048
TEMPERATURE = 0.0

DB_PATH = os.path.join(os.path.dirname(__file__), "..", "observatory.db")
TASKS_DIR = os.path.join(os.path.dirname(__file__), "tasks")

SITE_URL = "https://ai-product-index.vercel.app"
SITE_NAME = "Agentic Commerce Observatory"
