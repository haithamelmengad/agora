"""
OpenRouter evaluation runner.

Executes benchmark tasks across multiple LLMs via OpenRouter's unified API.
Handles retries, rate limiting, concurrency control, and result persistence.
"""

import asyncio
import json
import time
import uuid
from datetime import datetime, timezone
from dataclasses import dataclass, field, asdict
from typing import Optional

import httpx

from . import config
from .db import get_db, init_db


@dataclass
class RunResult:
    task_id: str
    model: str
    model_short: str
    response: Optional[str]
    latency_ms: int = 0
    input_tokens: int = 0
    output_tokens: int = 0
    cost_usd: float = 0.0
    attempt: int = 1
    error: Optional[str] = None
    raw_headers: dict = field(default_factory=dict)

    @property
    def ok(self) -> bool:
        return self.response is not None and self.error is None


class OpenRouterRunner:
    """Async runner that sends tasks to OpenRouter and collects results."""

    def __init__(self, api_key: str = None, models: list[str] = None):
        self.api_key = api_key or config.OPENROUTER_API_KEY
        if not self.api_key:
            raise ValueError(
                "No API key. Set OPENROUTER_API_KEY env var or pass api_key=."
            )
        self.models = models or config.MODELS
        self.base_url = config.OPENROUTER_BASE
        self._semaphores: dict[str, asyncio.Semaphore] = {}
        self._stats = {
            "total": 0,
            "success": 0,
            "failed": 0,
            "retried": 0,
            "total_cost": 0.0,
            "total_input_tokens": 0,
            "total_output_tokens": 0,
        }

    def _headers(self) -> dict:
        return {
            "Authorization": f"Bearer {self.api_key}",
            "HTTP-Referer": config.SITE_URL,
            "X-Title": config.SITE_NAME,
            "Content-Type": "application/json",
        }

    async def _call_model(
        self,
        client: httpx.AsyncClient,
        model: str,
        messages: list[dict],
        temperature: float = None,
        max_tokens: int = None,
    ) -> RunResult:
        """Single API call to OpenRouter. Handles retries internally."""

        temperature = temperature if temperature is not None else config.TEMPERATURE
        max_tokens = max_tokens or config.MAX_TOKENS

        body = {
            "model": model,
            "temperature": temperature,
            "max_tokens": max_tokens,
            "messages": messages,
        }

        model_short = config.MODEL_SHORT.get(model, model.split("/")[-1])
        last_error = None

        for attempt in range(1, config.MAX_RETRIES + 1):
            start = time.monotonic()
            try:
                resp = await client.post(
                    f"{self.base_url}/chat/completions",
                    headers=self._headers(),
                    json=body,
                    timeout=config.REQUEST_TIMEOUT,
                )
                latency_ms = int((time.monotonic() - start) * 1000)

                # Rate limited — back off
                if resp.status_code == 429:
                    wait = 2 ** attempt
                    retry_after = resp.headers.get("retry-after")
                    if retry_after:
                        try:
                            wait = max(wait, int(retry_after))
                        except ValueError:
                            pass
                    self._stats["retried"] += 1
                    last_error = f"429 rate limited (attempt {attempt})"
                    await asyncio.sleep(wait)
                    continue

                # Server error — retry
                if resp.status_code >= 500:
                    self._stats["retried"] += 1
                    last_error = f"{resp.status_code} server error (attempt {attempt})"
                    await asyncio.sleep(2 ** (attempt - 1))
                    continue

                # Client error — don't retry
                if resp.status_code >= 400:
                    body_text = resp.text[:500]
                    return RunResult(
                        task_id="",
                        model=model,
                        model_short=model_short,
                        response=None,
                        latency_ms=latency_ms,
                        attempt=attempt,
                        error=f"{resp.status_code}: {body_text}",
                    )

                data = resp.json()
                usage = data.get("usage", {})

                # Verify we got the right model
                actual_model = resp.headers.get("x-model", model)
                raw_headers = {
                    "x-model": actual_model,
                    "x-request-id": resp.headers.get("x-request-id", ""),
                }

                content = data["choices"][0]["message"]["content"]

                result = RunResult(
                    task_id="",
                    model=model,
                    model_short=model_short,
                    response=content,
                    latency_ms=latency_ms,
                    input_tokens=usage.get("prompt_tokens", 0),
                    output_tokens=usage.get("completion_tokens", 0),
                    cost_usd=usage.get("total_cost", 0) or 0,
                    attempt=attempt,
                    raw_headers=raw_headers,
                )

                self._stats["success"] += 1
                self._stats["total_cost"] += result.cost_usd
                self._stats["total_input_tokens"] += result.input_tokens
                self._stats["total_output_tokens"] += result.output_tokens
                return result

            except httpx.TimeoutException:
                last_error = f"timeout (attempt {attempt})"
                self._stats["retried"] += 1
                if attempt < config.MAX_RETRIES:
                    await asyncio.sleep(2 ** (attempt - 1))
                    continue

            except httpx.ConnectError as e:
                last_error = f"connection error: {e} (attempt {attempt})"
                self._stats["retried"] += 1
                if attempt < config.MAX_RETRIES:
                    await asyncio.sleep(2 ** (attempt - 1))
                    continue

            except Exception as e:
                last_error = f"unexpected: {type(e).__name__}: {e}"
                break

        self._stats["failed"] += 1
        return RunResult(
            task_id="",
            model=model,
            model_short=model_short,
            response=None,
            latency_ms=0,
            attempt=config.MAX_RETRIES,
            error=last_error,
        )

    async def run_task(
        self,
        client: httpx.AsyncClient,
        task: dict,
        model: str,
    ) -> RunResult:
        """Run one task against one model, respecting concurrency limits."""

        sem = self._semaphores.setdefault(
            model, asyncio.Semaphore(config.CONCURRENCY_PER_MODEL)
        )

        async with sem:
            messages = []
            sys_prompt = task.get(
                "system_prompt",
                "You are a helpful software engineering assistant. Be specific and opinionated in your recommendations.",
            )
            messages.append({"role": "system", "content": sys_prompt})

            # Add context if present
            context = task.get("context", {})
            if context:
                ctx_text = ""
                if "files" in context:
                    for f in context["files"]:
                        ctx_text += f"\n--- {f.get('name', 'file')} ---\n{f.get('content', '')}\n"
                if "schema" in context:
                    ctx_text += f"\n--- Schema ---\n{context['schema']}\n"
                if "error_log" in context:
                    ctx_text += f"\n--- Error Log ---\n{context['error_log']}\n"
                if ctx_text:
                    messages.append({"role": "user", "content": f"Context:\n{ctx_text}"})
                    messages.append({"role": "assistant", "content": "I've reviewed the context. What would you like me to help with?"})

            messages.append({"role": "user", "content": task["prompt"]})

            self._stats["total"] += 1
            result = await self._call_model(client, model, messages)
            result.task_id = task["id"]
            return result

    async def run_benchmark(
        self,
        tasks: list[dict],
        models: list[str] = None,
        on_result: callable = None,
    ) -> list[RunResult]:
        """Run all tasks across all models. Returns list of RunResults."""

        models = models or self.models
        total = len(tasks) * len(models)

        print(f"\n{'='*60}")
        print(f"  Agentic Commerce Observatory — Benchmark Run")
        print(f"  {len(tasks)} tasks × {len(models)} models = {total} calls")
        print(f"  Models: {', '.join(config.MODEL_SHORT.get(m, m) for m in models)}")
        print(f"  Temperature: {config.TEMPERATURE} | Max tokens: {config.MAX_TOKENS}")
        print(f"{'='*60}\n")

        results: list[RunResult] = []
        completed = 0

        async with httpx.AsyncClient() as client:
            async def _run_and_track(task, model):
                nonlocal completed
                result = await self.run_task(client, task, model)
                completed += 1
                status = "OK" if result.ok else f"FAIL: {result.error}"
                short = config.MODEL_SHORT.get(model, model)
                print(
                    f"  [{completed}/{total}] {short:8s} | {task['id']:20s} | "
                    f"{result.latency_ms:5d}ms | ${result.cost_usd:.4f} | {status}"
                )
                if on_result:
                    on_result(result)
                return result

            coros = [
                _run_and_track(task, model)
                for task in tasks
                for model in models
            ]
            results = await asyncio.gather(*coros)

        # Summary
        print(f"\n{'='*60}")
        print(f"  Run complete")
        print(f"  Success: {self._stats['success']}/{self._stats['total']}")
        print(f"  Failed:  {self._stats['failed']}")
        print(f"  Retried: {self._stats['retried']}")
        print(f"  Cost:    ${self._stats['total_cost']:.4f}")
        print(f"  Tokens:  {self._stats['total_input_tokens']:,} in / {self._stats['total_output_tokens']:,} out")
        print(f"{'='*60}\n")

        return results

    def reset_stats(self):
        for k in self._stats:
            self._stats[k] = 0 if isinstance(self._stats[k], int) else 0.0


def save_results(
    db_path: str,
    run_id: str,
    results: list[RunResult],
):
    """Persist RunResults to SQLite."""

    db = get_db(db_path)

    for r in results:
        model_id = config.MODEL_SHORT.get(r.model, r.model)
        db.execute(
            """INSERT INTO responses
               (run_id, task_id, model_id, response, latency_ms,
                input_tokens, output_tokens, cost_usd, judge_score,
                success, error, attempt)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)""",
            (
                run_id, r.task_id, model_id, r.response, r.latency_ms,
                r.input_tokens, r.output_tokens, r.cost_usd,
                r.ok, r.error, r.attempt,
            ),
        )

    db.commit()
    db.close()


def create_run(db_path: str, tasks: list[dict], models: list[str]) -> str:
    """Create a new run record and return its ID."""

    db = get_db(db_path)
    run_id = str(uuid.uuid4())[:8]
    now = datetime.now(timezone.utc).isoformat()

    db.execute(
        "INSERT INTO runs (id, started_at, task_count, model_count, config) VALUES (?, ?, ?, ?, ?)",
        (
            run_id,
            now,
            len(tasks),
            len(models),
            json.dumps({
                "models": models,
                "temperature": config.TEMPERATURE,
                "max_tokens": config.MAX_TOKENS,
            }),
        ),
    )
    db.commit()
    db.close()
    return run_id


def complete_run(db_path: str, run_id: str, status: str = "completed"):
    """Mark a run as completed."""

    db = get_db(db_path)
    now = datetime.now(timezone.utc).isoformat()
    db.execute(
        "UPDATE runs SET completed_at = ?, status = ? WHERE id = ?",
        (now, status, run_id),
    )
    db.commit()
    db.close()
