/**
 * OpenRouter API caller — port of observatory/runner.py
 * Handles retries, rate limiting, and concurrency control.
 */

const OPENROUTER_BASE = "https://openrouter.ai/api/v1";
const SITE_URL = "https://aiproductindex.com";
const SITE_NAME = "AI Product Index";

const MODELS = [
  "anthropic/claude-sonnet-4.5",
  "openai/gpt-4o",
  "google/gemini-2.5-flash",
  "x-ai/grok-3",
];

const MODEL_SHORT = {
  "anthropic/claude-sonnet-4.5": "C",
  "openai/gpt-4o": "G",
  "google/gemini-2.5-flash": "Ge",
  "x-ai/grok-3": "Gr",
};

const MAX_RETRIES = 3;
const REQUEST_TIMEOUT = 60000;
const MAX_TOKENS = 2048;
const TEMPERATURE = 0.0;
const CONCURRENCY_PER_MODEL = 3;

/**
 * Call a single model via OpenRouter with retries.
 * @returns {{ response: string|null, latency_ms: number, tokens_in: number, tokens_out: number, cost: number, error: string|null }}
 */
async function callModel(apiKey, model, messages) {
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    "HTTP-Referer": SITE_URL,
    "X-Title": SITE_NAME,
    "Content-Type": "application/json",
  };

  const body = {
    model,
    temperature: TEMPERATURE,
    max_tokens: MAX_TOKENS,
    messages,
  };

  let lastError = null;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    const start = Date.now();
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

      const resp = await fetch(`${OPENROUTER_BASE}/chat/completions`, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      const latency_ms = Date.now() - start;

      if (resp.status === 429) {
        const retryAfter = resp.headers.get("retry-after");
        const wait = Math.max(2 ** attempt, retryAfter ? parseInt(retryAfter) : 0);
        lastError = `429 rate limited (attempt ${attempt})`;
        await sleep(wait * 1000);
        continue;
      }

      if (resp.status >= 500) {
        lastError = `${resp.status} server error (attempt ${attempt})`;
        await sleep(2 ** (attempt - 1) * 1000);
        continue;
      }

      if (resp.status >= 400) {
        const text = await resp.text();
        return { response: null, latency_ms, tokens_in: 0, tokens_out: 0, cost: 0, error: `${resp.status}: ${text.slice(0, 500)}` };
      }

      const data = await resp.json();
      const usage = data.usage || {};
      const content = data.choices[0].message.content;

      return {
        response: content,
        latency_ms,
        tokens_in: usage.prompt_tokens || 0,
        tokens_out: usage.completion_tokens || 0,
        cost: usage.total_cost || 0,
        error: null,
      };
    } catch (err) {
      if (err.name === "AbortError") {
        lastError = `timeout (attempt ${attempt})`;
        if (attempt < MAX_RETRIES) {
          await sleep(2 ** (attempt - 1) * 1000);
          continue;
        }
      } else {
        lastError = `${err.name}: ${err.message}`;
        break;
      }
    }
  }

  return { response: null, latency_ms: 0, tokens_in: 0, tokens_out: 0, cost: 0, error: lastError };
}

/**
 * Run a single task against a single model.
 */
async function runTask(apiKey, task, model) {
  const messages = [];
  const sys = task.system_prompt || "You are a helpful software engineering assistant. Be specific and opinionated in your recommendations.";
  messages.push({ role: "system", content: sys });
  messages.push({ role: "user", content: task.prompt });

  const result = await callModel(apiKey, model, messages);
  return { task_id: task.id, model, model_short: MODEL_SHORT[model] || model.split("/").pop(), ...result };
}

/**
 * Run all tasks across all models with concurrency limits.
 * @returns {Array} results
 */
async function runBenchmark(apiKey, tasks, models) {
  models = models || MODELS;
  const results = [];

  // Build work queue: all (task, model) pairs
  const work = [];
  for (const task of tasks) {
    for (const model of models) {
      work.push({ task, model });
    }
  }

  // Semaphore per model
  const semaphores = {};
  for (const model of models) {
    semaphores[model] = { count: 0, queue: [] };
  }

  async function acquireSem(model) {
    const sem = semaphores[model];
    if (sem.count < CONCURRENCY_PER_MODEL) {
      sem.count++;
      return;
    }
    return new Promise((resolve) => sem.queue.push(resolve));
  }

  function releaseSem(model) {
    const sem = semaphores[model];
    if (sem.queue.length > 0) {
      const next = sem.queue.shift();
      next();
    } else {
      sem.count--;
    }
  }

  const promises = work.map(async ({ task, model }) => {
    await acquireSem(model);
    try {
      const result = await runTask(apiKey, task, model);
      results.push(result);
      return result;
    } finally {
      releaseSem(model);
    }
  });

  await Promise.all(promises);
  return results;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

module.exports = { runBenchmark, runTask, callModel, MODELS, MODEL_SHORT, CONCURRENCY_PER_MODEL };
