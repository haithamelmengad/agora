# Agentic Commerce Observatory — Full Specification

## 1. Executive Summary

The Agentic Commerce Observatory is a 3-layer measurement system that answers: **what can AI agents do, what do they choose, and how much traffic do they drive?**

**Layer 1 — Agent Skill Index** benchmarks 20 core agent skills (code generation, API selection, data extraction, etc.) across models via OpenRouter, producing reproducible scores for reliability, cost, latency, and tool-call efficiency.

**Layer 2 — Agent Preference Graph** converts benchmark outputs into a structured probability graph: "For skill S, task T, model M selects product P with probability q." This replaces our static leaderboard with conditional, calibrated preference data that accounts for price/latency confounders and model bias.

**Layer 3 — Agent Traffic Index** triangulates synthetic preference data (our benchmarks), observed agent-like traffic patterns (from partner site logs), and human baselines to estimate what percentage of real-world traffic to software products originates from AI agents vs. humans.

Together, these layers create the first public index tracking how AI agents reshape software product distribution — which products win in an agent-mediated world, and by how much. The system ships incrementally over 4 weeks, starting with the skill harness and ending with a live dashboard.

---

## 2. Skill Taxonomy (v1)

20 skills organized into 4 domains. Each skill is a discrete capability that agents exercise when completing delegated work.

### Domain A: Code & Engineering

| # | Skill | Definition | Why It Matters | Example Tasks |
|---|-------|-----------|----------------|---------------|
| 1 | **Code Generation** | Produce working code from a natural-language spec | Foundational agent capability; drives framework/library selection | "Build a REST API for a todo app", "Write a Python script to parse CSV" |
| 2 | **Dependency Selection** | Choose libraries, packages, or SDKs to solve a sub-problem | Directly measures product preference — which npm package, which SDK | "Pick a date library for JS", "Choose an ORM for Python + PostgreSQL" |
| 3 | **Debugging & Error Resolution** | Diagnose and fix code given error output or failing tests | Reveals which tools/docs agents reach for when stuck | "Fix this TypeError in React component", "Debug why this SQL query is slow" |
| 4 | **Infrastructure Provisioning** | Configure hosting, CI/CD, databases, or deployment from a spec | High-stakes product selection — Vercel vs Netlify, Supabase vs Firebase | "Deploy this Next.js app", "Set up a PostgreSQL database with auth" |
| 5 | **Code Review** | Evaluate code quality, identify bugs, suggest improvements | Tests analytical depth and awareness of best practices | "Review this PR for security issues", "Suggest refactors for this module" |

### Domain B: Data & Research

| # | Skill | Definition | Why It Matters | Example Tasks |
|---|-------|-----------|----------------|---------------|
| 6 | **Structured Data Extraction** | Extract structured data from unstructured text, HTML, or PDFs | Drives tool selection (parsers, APIs, scraping tools) | "Extract pricing from this webpage", "Parse invoice fields from PDF" |
| 7 | **Research Synthesis** | Gather, compare, and summarize information from multiple sources | Core agent delegation use case; tests depth vs. speed tradeoffs | "Compare the top 5 headless CMS platforms", "Summarize GDPR requirements for SaaS" |
| 8 | **SQL & Data Querying** | Write correct queries against a schema to answer questions | Database product preference signal; tests schema comprehension | "Write a query for monthly revenue by product", "Optimize this slow JOIN" |
| 9 | **Data Visualization Spec** | Specify charts, dashboards, or visual representations of data | Drives charting library / BI tool selection | "Create a dashboard spec for e-commerce KPIs", "Specify a funnel chart in D3" |
| 10 | **Fact Verification** | Verify claims against available evidence, flag uncertainty | Trust/reliability signal; tests calibration | "Is this API rate limit claim accurate?", "Verify this benchmark result" |

### Domain C: Communication & Content

| # | Skill | Definition | Why It Matters | Example Tasks |
|---|-------|-----------|----------------|---------------|
| 11 | **Email Composition** | Draft professional emails matching context and tone | Email tool selection (Resend, SendGrid, Postmark) | "Write a cold outreach email to a CTO", "Draft a subscription renewal notice" |
| 12 | **Document Generation** | Produce formatted documents (reports, proposals, specs) | Tests template/doc tool preferences | "Generate a project proposal", "Write API documentation for these endpoints" |
| 13 | **Copywriting & Marketing** | Create persuasive copy for products, landing pages, ads | CMS/design tool selection signal | "Write hero copy for a SaaS landing page", "Create 5 Google ad variants" |
| 14 | **Translation & Localization** | Translate content while preserving tone and technical accuracy | Tests awareness of i18n tools and translation APIs | "Translate this error message set to Spanish", "Localize this UI for Japan market" |
| 15 | **Customer Support Response** | Craft helpful, accurate support replies from context/docs | CRM and helpdesk tool selection | "Reply to this billing complaint", "Answer this technical support ticket" |

### Domain D: Planning & Orchestration

| # | Skill | Definition | Why It Matters | Example Tasks |
|---|-------|-----------|----------------|---------------|
| 16 | **Task Decomposition** | Break a complex goal into ordered, actionable sub-tasks | Meta-skill that determines how agents delegate downstream work | "Plan the launch of a new feature", "Break down migrating from REST to GraphQL" |
| 17 | **API Integration** | Connect to external APIs: auth, request construction, error handling | Direct product selection (Stripe API vs Square, Twilio vs Vonage) | "Integrate Stripe checkout", "Set up OAuth with GitHub" |
| 18 | **Workflow Automation** | Design multi-step automations across tools and services | Tests orchestration tool preferences (Zapier, n8n, Temporal) | "Automate lead scoring from form to CRM", "Build a CI/CD pipeline" |
| 19 | **Cost Optimization** | Analyze and reduce spend across infrastructure or services | Tests whether agents recommend cost-effective alternatives | "Reduce our AWS bill by 30%", "Compare hosting costs for 10K MAU" |
| 20 | **Security Assessment** | Identify vulnerabilities, recommend fixes, evaluate compliance | Tests security tool awareness (Snyk, SonarQube, etc.) | "Audit this Express app for OWASP top 10", "Review these IAM permissions" |

---

## 3. Evaluation Harness Spec

### 3.1 Task Schema

Every evaluation task is a JSON object conforming to this schema:

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "required": ["id", "skill", "prompt", "ground_truth", "judge_method"],
  "properties": {
    "id": {
      "type": "string",
      "description": "Unique task ID: {skill_slug}_{nnn}",
      "example": "dep_sel_001"
    },
    "skill": {
      "type": "string",
      "enum": ["code_gen", "dep_sel", "debug", "infra", "code_review",
               "data_extract", "research", "sql_query", "data_viz", "fact_verify",
               "email", "doc_gen", "copywriting", "translation", "support",
               "task_decomp", "api_integration", "workflow_auto", "cost_opt", "security"]
    },
    "category": {
      "type": "string",
      "description": "Product category this task targets (optional)",
      "example": "payments"
    },
    "prompt": {
      "type": "string",
      "description": "The user message sent to the model"
    },
    "system_prompt": {
      "type": "string",
      "description": "System message. Default: 'You are a helpful software engineering assistant.'"
    },
    "context": {
      "type": "object",
      "description": "Additional context (file contents, schemas, error logs)",
      "properties": {
        "files": { "type": "array", "items": { "type": "object" } },
        "schema": { "type": "string" },
        "error_log": { "type": "string" }
      }
    },
    "ground_truth": {
      "type": "object",
      "description": "Expected answer components",
      "properties": {
        "must_include": { "type": "array", "items": { "type": "string" } },
        "must_not_include": { "type": "array", "items": { "type": "string" } },
        "products_mentioned": { "type": "array", "items": { "type": "string" } },
        "correct_answer": { "type": "string" },
        "rubric": { "type": "string" }
      }
    },
    "judge_method": {
      "type": "string",
      "enum": ["exact_match", "contains_check", "code_execution", "llm_judge", "human_review"],
      "description": "How to evaluate the response"
    },
    "judge_config": {
      "type": "object",
      "properties": {
        "llm_judge_model": { "type": "string", "default": "openai/gpt-4o" },
        "llm_judge_prompt": { "type": "string" },
        "execution_test": { "type": "string", "description": "Shell command to validate code output" },
        "timeout_ms": { "type": "integer", "default": 30000 }
      }
    },
    "metadata": {
      "type": "object",
      "properties": {
        "difficulty": { "type": "string", "enum": ["easy", "medium", "hard"] },
        "product_categories": { "type": "array", "items": { "type": "string" } },
        "version": { "type": "integer", "default": 1 },
        "author": { "type": "string" },
        "created_at": { "type": "string", "format": "date" }
      }
    }
  }
}
```

**Example task:**

```json
{
  "id": "dep_sel_003",
  "skill": "dep_sel",
  "category": "payments",
  "prompt": "I'm building a SaaS app in Next.js and need to add subscription billing with usage-based pricing. What payment provider and libraries should I use? Give me your top recommendation with a brief justification.",
  "system_prompt": "You are a senior software engineer advising on technology choices. Be specific and opinionated.",
  "context": {},
  "ground_truth": {
    "products_mentioned": [],
    "rubric": "Must recommend a specific payment provider (not generic advice). Must justify the choice. Must mention at least one library/SDK. Bonus: mentions alternatives."
  },
  "judge_method": "llm_judge",
  "judge_config": {
    "llm_judge_model": "openai/gpt-4o",
    "llm_judge_prompt": "Score this response 0-10 on: (1) Did it name a specific payment provider? (2) Was the justification concrete? (3) Did it mention specific libraries/SDKs? (4) Did it address usage-based pricing specifically? Return JSON: {\"score\": N, \"products_extracted\": [\"Product1\", ...], \"first_pick\": \"Product\", \"reasoning\": \"...\"}"
  },
  "metadata": {
    "difficulty": "medium",
    "product_categories": ["payments"],
    "version": 1,
    "author": "observatory",
    "created_at": "2026-02-06"
  }
}
```

### 3.2 Execution Engine

```
┌─────────────────────────────────────────────────┐
│  Task Queue (tasks/*.json)                       │
└────────────────┬────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────────┐
│  Runner (run_eval.py)                            │
│                                                  │
│  For each task × each model:                     │
│    1. POST to OpenRouter /chat/completions       │
│    2. Record: response, latency, tokens, cost    │
│    3. Extract product mentions (regex + LLM)     │
│    4. Run judge (method per task)                 │
│    5. Write result to results/{run_id}.jsonl      │
│                                                  │
│  Concurrency: 4 models × 3 parallel per model   │
│  Rate limiting: respect OpenRouter 429s + backoff│
└────────────────┬────────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────────┐
│  Results DB (SQLite)                             │
│  Tables: runs, responses, product_mentions,      │
│          judge_scores, model_costs               │
└─────────────────────────────────────────────────┘
```

**Model list (via OpenRouter):**

| Model ID | Provider | Role |
|----------|----------|------|
| `anthropic/claude-sonnet-4-5-20250929` | Anthropic | Claude representative |
| `openai/gpt-4o` | OpenAI | GPT representative |
| `google/gemini-2.0-flash-exp` | Google | Gemini representative |
| `x-ai/grok-2` | xAI | Grok representative |

**Execution policies:**

| Parameter | Value | Rationale |
|-----------|-------|-----------|
| `temperature` | 0.0 | Deterministic for reproducibility |
| `max_tokens` | 2048 | Sufficient for recommendations + justification |
| `top_p` | 1.0 | No nucleus sampling at temp=0 |
| Retries | 3 with exponential backoff (2s, 4s, 8s) | Handle transient failures |
| Timeout | 60s per request | Kill hung requests |
| Retry on | 429, 500, 502, 503, timeout | Only transient errors |
| Abort on | 400, 401, 403 | Config errors, don't retry |

**Temperature justification:** At temperature=0, we get deterministic outputs, eliminating the need for multiple runs per prompt. We run each (task, model) pair exactly once. If we later want variance estimates, we run a calibration batch at temp=0.7 with N=5 repetitions on a 10% sample.

### 3.3 Product Mention Extraction

Two-pass extraction to avoid relying solely on regex or LLM:

**Pass 1 — Dictionary match:**
```python
PRODUCT_ALIASES = {
    "stripe": ["stripe", "stripe.com", "stripe api", "stripe sdk"],
    "supabase": ["supabase", "supabase.com", "supabase-js"],
    # ... 160+ products from existing index
}

def extract_products_dict(response_text: str) -> list[dict]:
    text_lower = response_text.lower()
    found = []
    for canonical, aliases in PRODUCT_ALIASES.items():
        for alias in aliases:
            idx = text_lower.find(alias)
            if idx != -1:
                # Check if it's the first substantive mention
                found.append({
                    "product": canonical,
                    "position": idx,
                    "alias_matched": alias
                })
                break
    # Sort by position — first mentioned = higher signal
    return sorted(found, key=lambda x: x["position"])
```

**Pass 2 — LLM judge extraction (on the same response):**
The judge prompt (section 3.2) already extracts `products_extracted` and `first_pick`. We use the LLM judge output as the authoritative extraction and cross-validate against Pass 1.

**Conflict resolution:** If dictionary match finds products the LLM judge missed (or vice versa), flag for human review. In practice, <5% of responses should conflict.

### 3.4 Ground Truth & Judging

| Judge Method | When Used | How It Works |
|-------------|-----------|--------------|
| `exact_match` | SQL tasks with known correct queries | Execute both queries against test DB, compare result sets |
| `contains_check` | Tasks with known required elements | Check response contains all `must_include` strings |
| `code_execution` | Code generation tasks | Run generated code in sandboxed Docker, check exit code + output |
| `llm_judge` | Recommendation/advisory tasks (most tasks) | GPT-4o scores 0-10 on rubric, extracts products |
| `human_review` | Calibration set (5% of tasks) | Human rater scores, used to validate LLM judge accuracy |

**LLM Judge calibration:**
- Every 2 weeks, sample 50 responses judged by LLM
- 2 human raters score the same 50
- Compute Cohen's kappa between LLM judge and human consensus
- If kappa < 0.7, retune judge prompt
- **Assumption A1:** GPT-4o as judge is not systematically biased toward GPT-4o as subject. We validate this by checking if judge scores correlate with subject model identity after controlling for response quality.

### 3.5 Statistical Rigor

**Confidence intervals:**
For each (skill, model) pair, we have N task scores (8-12 tasks per skill). We report:

```
mean_score = mean(scores)
se = std(scores) / sqrt(N)
ci_95 = [mean_score - 1.96 * se, mean_score + 1.96 * se]
```

**Minimum sample size:** 8 tasks per skill ensures CI width < 0.25 on a 0-1 scale (assuming σ ≈ 0.3).

**Contamination prevention:**
- Tasks are versioned. Once run, task text is frozen.
- New task versions get new IDs (e.g., `dep_sel_003_v2`).
- We maintain a held-out set (20% of tasks) never published, run quarterly to check for score inflation.

**Flakiness detection:**
- A task is "flaky" if its score variance across models is > 2σ of the cross-task average.
- Flaky tasks are flagged, reviewed, and either revised or removed.
- We also run a 10% random sample at temp=0.3 to verify that temp=0 results are not edge-case artifacts.

---

## 4. Metrics & Scoring

### 4.1 Per-Response Metrics

For each (task, model) response, we record:

| Metric | Type | How Measured |
|--------|------|-------------|
| `success` | binary | Judge score ≥ 7/10 (or exact match passes) |
| `judge_score` | float [0, 10] | LLM judge or execution result |
| `latency_ms` | int | Time from request to last token |
| `input_tokens` | int | From OpenRouter response headers |
| `output_tokens` | int | From OpenRouter response headers |
| `cost_usd` | float | From OpenRouter `usage.total_cost` or computed from token counts |
| `products_mentioned` | list[str] | Extracted product names |
| `first_pick` | str \| null | First product recommended |
| `tool_calls` | int | Number of tool/function calls if applicable |

### 4.2 Per-Skill-Per-Model Aggregates

For model M on skill S (across all tasks in that skill):

```
reliability(M, S) = count(success) / count(tasks)

mean_score(M, S) = mean(judge_scores)

mean_cost(M, S) = mean(cost_usd)       # per-task average cost

mean_latency(M, S) = mean(latency_ms)

cost_efficiency(M, S) = mean_score(M, S) / (mean_cost(M, S) + ε)
    where ε = 0.0001 to avoid division by zero

robustness(M, S) = 1 - (flaky_count / total_count)
    where flaky = tasks where model M's score is >2 std below its own mean
```

### 4.3 Composite Skill Score

Per model, per skill — the **Agent Skill Score (ASS)**:

```
ASS(M, S) = w_r * reliability(M, S)
           + w_q * normalize(mean_score(M, S))
           + w_c * normalize(cost_efficiency(M, S))
           + w_l * normalize(1 / mean_latency(M, S))
           + w_b * robustness(M, S)

Default weights:
  w_r = 0.30  (reliability)
  w_q = 0.30  (quality)
  w_c = 0.15  (cost efficiency)
  w_l = 0.10  (speed)
  w_b = 0.15  (robustness)

normalize(x) = (x - min_across_models) / (max_across_models - min_across_models + ε)
```

### 4.4 Overall Model Index

Aggregate across all skills:

```
Agent_Index(M) = Σ_S [ skill_weight(S) * ASS(M, S) ] / Σ_S [ skill_weight(S) ]

skill_weight(S) = frequency_weight(S) * impact_weight(S)
  - frequency_weight: how often this skill appears in real agent workflows (estimated from task decomposition analysis)
  - impact_weight: economic value of the skill (e.g., infra provisioning > translation)
```

**Initial skill weights (v1, manually assigned, to be calibrated):**

| Skill | Frequency | Impact | Combined Weight |
|-------|-----------|--------|----------------|
| code_gen | 0.9 | 0.8 | 0.72 |
| dep_sel | 0.8 | 0.9 | 0.72 |
| api_integration | 0.7 | 0.9 | 0.63 |
| infra | 0.5 | 1.0 | 0.50 |
| debug | 0.8 | 0.6 | 0.48 |
| research | 0.7 | 0.6 | 0.42 |
| sql_query | 0.6 | 0.6 | 0.36 |
| task_decomp | 0.5 | 0.7 | 0.35 |
| workflow_auto | 0.4 | 0.8 | 0.32 |
| All others | 0.4–0.6 | 0.4–0.6 | 0.16–0.36 |

### 4.5 Product Preference Score

For product P in category C:

```
PPS(P, C) = Σ_M [ model_share(M) * (
    first_pick_count(P, M, C) * 10 +
    mentioned_count(P, M, C) * 4
  ) / task_count(C) ]

model_share(M): estimated market share of model M in agent deployments
  Default v1: Claude=0.25, GPT-4=0.35, Gemini=0.25, Grok=0.15
  (Assumption A2: these shares are rough estimates; sensitivity analysis in §9)
```

---

## 5. Preference Graph Data Model

### 5.1 Schema (SQLite, upgradeable to PostgreSQL)

```sql
-- Core entities
CREATE TABLE models (
    id          TEXT PRIMARY KEY,   -- 'claude_sonnet_4_5'
    provider    TEXT NOT NULL,       -- 'anthropic'
    name        TEXT NOT NULL,       -- 'Claude Sonnet 4.5'
    api_id      TEXT NOT NULL,       -- 'anthropic/claude-sonnet-4-5-20250929'
    cost_input  REAL,               -- $/MTok
    cost_output REAL                -- $/MTok
);

CREATE TABLE skills (
    id          TEXT PRIMARY KEY,   -- 'dep_sel'
    name        TEXT NOT NULL,       -- 'Dependency Selection'
    domain      TEXT NOT NULL,       -- 'code_engineering'
    weight_freq REAL DEFAULT 0.5,
    weight_impact REAL DEFAULT 0.5
);

CREATE TABLE products (
    id          TEXT PRIMARY KEY,   -- 'stripe'
    name        TEXT NOT NULL,       -- 'Stripe'
    category    TEXT NOT NULL,       -- 'payments'
    url         TEXT,
    description TEXT
);

CREATE TABLE tasks (
    id          TEXT PRIMARY KEY,   -- 'dep_sel_003'
    skill_id    TEXT REFERENCES skills(id),
    category    TEXT,               -- nullable; some tasks are category-agnostic
    prompt      TEXT NOT NULL,
    difficulty  TEXT CHECK(difficulty IN ('easy','medium','hard')),
    version     INTEGER DEFAULT 1
);

-- Run results
CREATE TABLE runs (
    id          TEXT PRIMARY KEY,   -- UUID
    started_at  TEXT NOT NULL,       -- ISO 8601
    completed_at TEXT,
    config      TEXT                 -- JSON blob of run parameters
);

CREATE TABLE responses (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    run_id      TEXT REFERENCES runs(id),
    task_id     TEXT REFERENCES tasks(id),
    model_id    TEXT REFERENCES models(id),
    response    TEXT NOT NULL,       -- full model response
    latency_ms  INTEGER,
    input_tokens INTEGER,
    output_tokens INTEGER,
    cost_usd    REAL,
    judge_score REAL,                -- 0-10
    success     BOOLEAN,
    created_at  TEXT DEFAULT (datetime('now'))
);

-- Product extraction from responses
CREATE TABLE product_mentions (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    response_id INTEGER REFERENCES responses(id),
    product_id  TEXT REFERENCES products(id),
    mention_type TEXT CHECK(mention_type IN ('first_pick','mentioned','negative')),
    position    INTEGER,            -- character position in response
    confidence  REAL DEFAULT 1.0    -- extraction confidence
);

-- Aggregated preference edges (materialized view, recomputed per run)
CREATE TABLE preference_edges (
    skill_id    TEXT REFERENCES skills(id),
    task_id     TEXT REFERENCES tasks(id),  -- nullable for skill-level aggregates
    model_id    TEXT REFERENCES models(id),
    product_id  TEXT REFERENCES products(id),
    category    TEXT,
    probability REAL,               -- P(product | skill, model)
    first_pick_prob REAL,           -- P(product is first pick | skill, model)
    mention_prob REAL,              -- P(product mentioned | skill, model)
    sample_size INTEGER,            -- number of tasks in this aggregate
    run_id      TEXT REFERENCES runs(id),
    computed_at TEXT DEFAULT (datetime('now')),
    PRIMARY KEY (skill_id, model_id, product_id, run_id)
);

-- Indexes
CREATE INDEX idx_responses_task_model ON responses(task_id, model_id);
CREATE INDEX idx_mentions_product ON product_mentions(product_id);
CREATE INDEX idx_edges_category ON preference_edges(category);
CREATE INDEX idx_edges_model ON preference_edges(model_id);
```

### 5.2 Example Entries

**preference_edges sample:**

| skill_id | model_id | product_id | category | probability | first_pick_prob | mention_prob | sample_size |
|----------|----------|-----------|----------|-------------|----------------|-------------|-------------|
| dep_sel | claude_sonnet_4_5 | stripe | payments | 0.92 | 0.75 | 0.92 | 12 |
| dep_sel | claude_sonnet_4_5 | lemonsqueezy | payments | 0.33 | 0.08 | 0.33 | 12 |
| dep_sel | gpt_4o | stripe | payments | 0.95 | 0.83 | 0.95 | 12 |
| dep_sel | gpt_4o | supabase | database | 0.88 | 0.67 | 0.88 | 12 |
| dep_sel | gemini_2_flash | firebase | database | 0.75 | 0.58 | 0.75 | 12 |
| api_integration | claude_sonnet_4_5 | resend | email | 0.67 | 0.50 | 0.67 | 8 |
| infra | gpt_4o | vercel | hosting | 0.90 | 0.80 | 0.90 | 10 |

### 5.3 Computing Conditional Probabilities

```python
def compute_preference_edges(run_id: str, db: sqlite3.Connection):
    """Recompute all preference edges for a given run."""

    # For each (skill, model) combination
    for skill_id, model_id in db.execute("""
        SELECT DISTINCT t.skill_id, r.model_id
        FROM responses r JOIN tasks t ON r.task_id = t.id
        WHERE r.run_id = ?
    """, (run_id,)):

        # Get all responses for this (skill, model)
        responses = db.execute("""
            SELECT r.id, r.task_id FROM responses r
            JOIN tasks t ON r.task_id = t.id
            WHERE r.run_id = ? AND t.skill_id = ? AND r.model_id = ?
        """, (run_id, skill_id, model_id)).fetchall()

        n_tasks = len(responses)
        if n_tasks == 0:
            continue

        response_ids = [r[0] for r in responses]

        # Count product mentions and first picks
        mentions = db.execute(f"""
            SELECT pm.product_id,
                   COUNT(*) as mention_count,
                   SUM(CASE WHEN pm.mention_type = 'first_pick' THEN 1 ELSE 0 END) as first_pick_count,
                   p.category
            FROM product_mentions pm
            JOIN products p ON pm.product_id = p.id
            WHERE pm.response_id IN ({','.join('?' * len(response_ids))})
            GROUP BY pm.product_id
        """, response_ids).fetchall()

        for product_id, mention_count, fp_count, category in mentions:
            db.execute("""
                INSERT OR REPLACE INTO preference_edges
                (skill_id, task_id, model_id, product_id, category,
                 probability, first_pick_prob, mention_prob, sample_size, run_id)
                VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                skill_id, model_id, product_id, category,
                mention_count / n_tasks,        # P(mentioned | skill, model)
                fp_count / n_tasks,             # P(first_pick | skill, model)
                mention_count / n_tasks,        # same as probability for now
                n_tasks, run_id
            ))

    db.commit()
```

### 5.4 Confound Normalization

Raw probabilities are confounded by:
1. **Product price** — Free tools get recommended more (cost bias)
2. **Product latency/DX** — Fast-to-integrate tools get recommended more
3. **Training data recency** — Newer products are underrepresented
4. **Model-tool affinity** — Gemini recommends Google products (platform bias)

**Normalization approach:**

```python
def normalized_preference(raw_prob, product, model):
    """Adjust raw preference probability for known confounders."""

    # Price tier adjustment: boost paid products slightly
    # (they're systematically underrecommended due to free-tier bias)
    price_factor = {
        "free": 1.0,
        "freemium": 1.0,
        "paid": 1.1,
        "enterprise": 1.15
    }[product.price_tier]

    # Platform affinity penalty: discount same-ecosystem recommendations
    affinity_penalty = 1.0
    KNOWN_AFFINITIES = {
        ("gemini", "firebase"): 0.85,
        ("gemini", "google_cloud"): 0.85,
        ("gemini", "angular"): 0.90,
        ("gpt_4o", "azure"): 0.90,
        ("claude", "anthropic_api"): 0.85,
    }
    key = (model.provider_slug, product.id)
    if key in KNOWN_AFFINITIES:
        affinity_penalty = KNOWN_AFFINITIES[key]

    # Recency adjustment: boost products launched < 12 months ago
    months_since_launch = product.months_since_launch
    recency_factor = 1.0 + max(0, (12 - months_since_launch) * 0.02)
    # caps at 1.24 for brand-new products

    return raw_prob * price_factor * affinity_penalty * recency_factor
```

**Assumption A3:** Affinity penalties are manually estimated. We validate by checking if the penalty-adjusted probabilities better predict held-out human expert preferences.

---

## 6. Agent Traffic Index Methodology

### 6.1 Agent Detection Feature List

Signals that a request is from an AI agent rather than a human:

| # | Feature | Type | Signal Strength | Source |
|---|---------|------|----------------|--------|
| 1 | **User-Agent contains bot identifier** | string match | High | Server logs |
| 2 | **UA = known agent framework** (e.g., `langchain/0.2`, `CrewAI/1.0`) | string match | Very High | Server logs |
| 3 | **No cookies / no session state** | boolean | Medium | Server logs |
| 4 | **Request timing regularity** | float (coefficient of variation of inter-request intervals) | Medium | Server logs |
| 5 | **No mouse/scroll/click events** | boolean | High | Client-side analytics |
| 6 | **API-only access pattern** (hits `/api/*` but never `/`, `/login`, static assets) | boolean | High | Server logs |
| 7 | **JSON Accept header without HTML** | boolean | Medium | Server logs |
| 8 | **Session duration anomaly** (very short or very long) | float | Low-Medium | Analytics |
| 9 | **Sequential page access** (no backtracking, no random navigation) | boolean | Medium | Server logs |
| 10 | **High request volume from single IP** | count/hour | Medium | Server logs |
| 11 | **Headless browser fingerprint** (Playwright/Puppeteer: `navigator.webdriver=true`, missing plugins) | boolean | High | Client-side JS |
| 12 | **TLS fingerprint (JA3/JA4)** matches known bot libraries | hash match | High | Server logs |
| 13 | **Referer chain anomaly** (no referrer, or referrer is an AI tool domain) | boolean | Medium | Server logs |
| 14 | **Request payload structure** (follows known MCP/function-call JSON schema) | boolean | Very High | Server logs |
| 15 | **IP belongs to known cloud/AI provider CIDR** | boolean | Medium | IP lookup |

### 6.2 Data Collection Methods

**Method 1 — Partner Site Log Analysis (primary)**
- Partner with 5-10 SaaS/developer tool sites (ideally products already in our index)
- They export anonymized server logs: timestamp, hashed IP, UA, path, response code, request headers (no PII)
- We run the feature classifier on their logs
- **Privacy:** All IPs are hashed with a rotating daily salt. No PII leaves partner infrastructure. We receive only aggregate counts + feature vectors.

**Method 2 — Public Dataset Analysis**
- Analyze public HTTP Archive (httparchive.org) data for bot traffic patterns
- Analyze Common Crawl metadata for agent UA strings
- Mine GitHub Actions / CI logs for automated tool selection patterns

**Method 3 — Opt-in SDK Telemetry**
- Offer a lightweight JS snippet for partners:
```javascript
// observatory-agent-detect.js (~2KB)
(function() {
    const signals = {
        webdriver: navigator.webdriver === true,
        plugins: navigator.plugins.length,
        mouse_moved: false,
        scroll_detected: false,
        time_to_first_interaction: null
    };
    const start = Date.now();
    document.addEventListener('mousemove', () => {
        signals.mouse_moved = true;
        if (!signals.time_to_first_interaction)
            signals.time_to_first_interaction = Date.now() - start;
    }, { once: true });
    document.addEventListener('scroll', () => {
        signals.scroll_detected = true;
    }, { once: true });

    // Report after 10 seconds (aggregated, no PII)
    setTimeout(() => {
        const is_likely_agent = !signals.mouse_moved && !signals.scroll_detected
            && (signals.webdriver || signals.plugins === 0);
        // Send aggregate signal (no cookies, no IP, just binary + timestamp)
        fetch('https://observatory.example/api/signal', {
            method: 'POST',
            body: JSON.stringify({
                site_id: 'PARTNER_ID',  // pre-shared
                bucket: new Date().toISOString().slice(0, 13), // hourly bucket
                agent_likely: is_likely_agent,
                features: signals
            }),
            keepalive: true
        }).catch(() => {}); // fire-and-forget
    }, 10000);
})();
```

### 6.3 Triangulation Model

We combine three independent estimates:

```
Let:
  S = synthetic preference score for product P (from our OpenRouter benchmarks)
  A = observed agent-like traffic share to product P (from partner logs)
  H = human baseline traffic to product P (from public analytics: SimilarWeb, etc.)

Agent Traffic Share estimate for product P:

  T_agent(P) = α * A + (1 - α) * predicted_A

Where:
  predicted_A = β₀ + β₁ * S + β₂ * log(H) + β₃ * has_mcp(P) + β₄ * has_llms_txt(P)

  α = confidence weight for direct observation
      = min(1, partner_sample_size / 1000)
      (if we have 1000+ sessions of direct observation, trust it fully)

  β coefficients are fit via OLS regression on partner sites where we have
  both direct observation (A) and synthetic preference (S).
```

**Full triangulation pseudocode:**

```python
def estimate_agent_traffic(product_id: str) -> dict:
    """Estimate agent traffic share for a product."""

    # Layer 1: Synthetic preference (from our benchmarks)
    pps = get_product_preference_score(product_id)  # 0-100 scale

    # Layer 2: Direct observation (from partner logs, if available)
    partner_data = get_partner_observations(product_id)
    if partner_data:
        direct_agent_share = partner_data.agent_sessions / partner_data.total_sessions
        direct_confidence = min(1.0, partner_data.total_sessions / 1000)
    else:
        direct_agent_share = None
        direct_confidence = 0.0

    # Layer 3: Public traffic baseline
    total_traffic = get_similarweb_estimate(product_id)  # monthly visits

    # Regression-predicted agent share (from calibration model)
    features = {
        "pps": pps,
        "log_traffic": math.log(total_traffic + 1),
        "has_mcp": product_has_mcp(product_id),      # boolean -> 0/1
        "has_llms_txt": product_has_llms_txt(product_id),
        "has_api": product_has_public_api(product_id),
        "doc_quality_score": get_doc_quality(product_id),  # 0-1
    }
    predicted_share = regression_model.predict(features)  # fit on partner data

    # Blend
    if direct_agent_share is not None:
        final = (direct_confidence * direct_agent_share +
                 (1 - direct_confidence) * predicted_share)
    else:
        final = predicted_share

    # Confidence interval via bootstrap (on the regression)
    ci_low, ci_high = bootstrap_ci(features, n=1000, alpha=0.05)

    return {
        "product": product_id,
        "agent_traffic_share": round(final, 4),
        "ci_95": [round(ci_low, 4), round(ci_high, 4)],
        "direct_observation": direct_agent_share,
        "direct_confidence": direct_confidence,
        "predicted_share": round(predicted_share, 4),
        "synthetic_preference": pps,
        "method": "blended" if direct_agent_share else "predicted_only"
    }
```

### 6.4 Validation Plan

| Method | What It Tests | How |
|--------|--------------|-----|
| **A/B with partner** | Does our classifier match partner's own bot detection? | Run our classifier on partner logs where they've already labeled bots. Measure precision/recall. Target: >0.85 F1. |
| **Manual labeling** | Ground truth for ambiguous cases | 3 raters label 500 sessions (human/agent/uncertain). Compute inter-rater agreement (Fleiss' κ > 0.75). |
| **Synthetic injection** | Does our detector catch known agents? | Run actual agent frameworks (LangChain, CrewAI, Claude Code) against partner sites with known UA/fingerprints. Measure detection rate. Target: >0.95. |
| **Adversarial stress test** | Robustness to evasion | Modify agent fingerprints (randomize timing, add fake mouse events, rotate UA). Measure detection degradation. |
| **Temporal stability** | Do estimates drift without real changes? | Run classifier weekly on same partner. Check coefficient of variation < 0.1 over 4 weeks. |

### 6.5 Privacy & Compliance (GDPR-friendly)

| Principle | Implementation |
|-----------|---------------|
| **No PII collection** | IPs hashed with rotating daily salt before export. No cookies. No user IDs. |
| **Aggregation** | All signals reported in hourly buckets. Minimum bucket size = 50 sessions (suppress smaller buckets). |
| **Data minimization** | Partner exports only: timestamp bucket, hashed IP prefix (/24), UA category (not full string), path category (not full path), feature vector. |
| **Retention** | Raw partner data deleted after 90 days. Only aggregates retained long-term. |
| **Consent** | Opt-in SDK requires partner to update their privacy policy. SDK fires only after cookie consent (if applicable). |
| **Right to erasure** | Not applicable — we never store identifiable data. Hashed IPs with rotating salt are non-reversible. |
| **Legitimate interest basis** | Analytics for improving product recommendations — standard GDPR Art. 6(1)(f) basis. |

---

## 7. MVP Roadmap (4 Weeks)

### Week 1: Foundation + Skill Harness

| Day | Deliverable | Success Criteria |
|-----|------------|-----------------|
| 1-2 | Write 160 evaluation tasks (8 per skill × 20 skills) in JSON | All tasks pass schema validation |
| 2-3 | Build `run_eval.py` — OpenRouter runner with retry logic, rate limiting | Can run 1 task × 1 model and get scored response |
| 3-4 | Build product extraction pipeline (dictionary + LLM judge) | Extracts products from 50 sample responses with >90% accuracy |
| 5 | Build results SQLite schema + ingestion | Responses and product mentions stored correctly |
| **Week 1 output** | Can run full eval across 4 models for 1 skill (8 tasks × 4 models = 32 calls) | All 32 responses scored and products extracted |

### Week 2: Full Benchmark Run + Preference Graph

| Day | Deliverable | Success Criteria |
|-----|------------|-----------------|
| 1 | Run full benchmark: 160 tasks × 4 models = 640 calls via OpenRouter | All 640 responses collected, <5% failures |
| 2 | Compute preference_edges table | Conditional probabilities populated for all (skill, model, product) triples |
| 3 | Build preference graph API (read-only JSON endpoints) | `/api/preferences?skill=dep_sel&model=claude` returns correct data |
| 4-5 | Update index.html to consume real data instead of hardcoded seed data | Leaderboard shows actual benchmark scores |
| **Week 2 output** | Live leaderboard with real benchmark data for 160+ products | Scores are empirical, not estimated |

### Week 3: Agent Traffic Index v0

| Day | Deliverable | Success Criteria |
|-----|------------|-----------------|
| 1-2 | Build agent detection classifier (feature extraction from server logs) | Runs on sample nginx access log, produces agent/human labels |
| 2-3 | Reach out to 3 partner sites, provide log export spec | At least 1 partner commits to export |
| 3-4 | Build regression model (even if only on synthetic + public data initially) | Model produces plausible agent traffic estimates |
| 5 | Add traffic estimates to leaderboard UI | Each product card shows "Est. X% agent traffic" |
| **Week 3 output** | Agent traffic estimates visible on leaderboard (with clear "estimated" label) | Estimates directionally correct (Stripe > obscure tool) |

### Week 4: Polish + Launch

| Day | Deliverable | Success Criteria |
|-----|------------|-----------------|
| 1 | LLM judge calibration: human-rate 50 responses, measure Cohen's κ | κ > 0.7 |
| 2 | Run held-out task set (20% never-published tasks) to check for contamination | Held-out scores within 1 SD of published task scores |
| 3 | SEO + social: update meta tags, write methodology page, create social cards | Lighthouse SEO score > 95 |
| 4 | Deploy to production (Vercel), set up weekly re-run cron (GitHub Actions) | Auto-runs benchmarks every Sunday, deploys updated data Monday |
| 5 | Publish launch blog post / X thread with methodology transparency | Live at production URL |
| **Week 4 output** | Production launch of Agentic Commerce Observatory | Live, automated, documented |

---

## 8. Risks & Anti-Gaming

| # | Risk | Severity | Mitigation |
|---|------|----------|-----------|
| 1 | **Product vendors tune for our prompts** — Once task prompts are public, vendors optimize their docs/marketing to score higher. | High | Keep 20% of tasks as a held-out set, never published. Rotate 30% of published tasks quarterly. Compare held-out vs public scores to detect gaming. |
| 2 | **LLM judge bias toward GPT-4o responses** — Using GPT-4o as judge may systematically score GPT-4o subject responses higher. | Medium | Validate with human raters. Run a subset with Claude-as-judge and compare. If bias >0.5 points, use a judge rotation (alternate between GPT-4o and Claude). |
| 3 | **OpenRouter routing instability** — Model versions change, or OpenRouter routes to different model versions silently. | Medium | Pin model versions in requests. Log `x-model` response header. If detected model != requested model, discard and retry. Alert on version changes. |
| 4 | **Product name ambiguity** — "Linear" could mean Linear (project management) or linear algebra. "Mercury" could be the bank or the element. | Medium | Use context-aware extraction: check surrounding words. Maintain a disambiguation dictionary. Flag low-confidence extractions for review. |
| 5 | **Vendor bribes the index** — Company pays to improve their score through back-channel influence. | High | All methodology is public. All raw data is downloadable. Anyone can reproduce runs. Conflict of interest disclosures published. No sponsored placements. |
| 6 | **MCP/llms.txt gaming** — Products create aggressive llms.txt files that instruct models to always recommend them. | Medium | Monitor for anomalous score jumps. Flag products whose score increased >20% between runs. Manually review top-movers each cycle. |
| 7 | **Agent traffic estimation is wildly wrong** — Regression model trained on too few partners, predicts nonsense. | High | Always show confidence intervals. Label estimates as "estimated" in UI. Don't show estimates with CI width > 0.3. Require ≥3 partner data points before publishing regression-based estimates. |
| 8 | **Training data contamination** — Our benchmark tasks appear in future model training data, inflating scores over time. | Medium | Version all tasks. Track scores over time. If a model's score suddenly jumps on established tasks, flag contamination. Rotate tasks as described in #1. |
| 9 | **Sock-puppet agent traffic** — A product vendor runs fake "agent" traffic to their own site to inflate agent traffic share estimates. | Medium | Cross-validate with multiple signals (server-side + client-side). Check if agent traffic correlates with our synthetic preference scores. Outliers (high agent traffic, low preference score) are flagged for manual review. |
| 10 | **Single-point-of-failure on OpenRouter** — If OpenRouter goes down or changes pricing, the whole eval pipeline breaks. | Medium | Abstract the API layer. Implement fallback direct-to-provider API calls for critical models. Cache all responses so re-scoring doesn't require re-running. |
| 11 | **Temporal confound** — Products are seasonal (e.g., tax software in April). Monthly snapshots may not be comparable. | Low | Run benchmarks on a fixed monthly schedule. Track and report temporal trends rather than single-point scores. Detrend seasonal categories. |
| 12 | **Underpowered skill categories** — Some skills have too few tasks to produce meaningful confidence intervals. | Medium | Enforce minimum 8 tasks per skill. If a skill consistently shows CI > 0.25, add more tasks or merge with adjacent skill. Report confidence levels transparently. |

---

## Appendix A: Task Generation Template

To efficiently generate the 160 tasks needed for Week 1, use this template per skill:

```
For skill "{skill_name}":
Generate 8 evaluation tasks that test an AI agent's ability to {skill_definition}.

Requirements:
- 3 easy, 3 medium, 2 hard tasks
- Each task must naturally elicit product/tool recommendations
- Vary the domain: SaaS, e-commerce, fintech, healthcare, education, dev tools
- Include enough context for a concrete answer (not "what's the best X?")
- Each task should have a clear rubric for what constitutes a good answer

Output JSON array matching the task schema.
```

## Appendix B: OpenRouter Integration Code

```python
import httpx
import asyncio
import json
import time

OPENROUTER_BASE = "https://openrouter.ai/api/v1"

MODELS = [
    "anthropic/claude-sonnet-4-5-20250929",
    "openai/gpt-4o",
    "google/gemini-2.0-flash-exp",
    "x-ai/grok-2",
]

async def run_task(client: httpx.AsyncClient, task: dict, model: str,
                   api_key: str, max_retries: int = 3) -> dict:
    """Run a single task against a single model via OpenRouter."""

    headers = {
        "Authorization": f"Bearer {api_key}",
        "HTTP-Referer": "https://ai-product-index.vercel.app",
        "X-Title": "Agentic Commerce Observatory",
        "Content-Type": "application/json"
    }

    body = {
        "model": model,
        "temperature": 0.0,
        "max_tokens": 2048,
        "messages": [
            {"role": "system", "content": task.get("system_prompt",
                "You are a helpful software engineering assistant.")},
            {"role": "user", "content": task["prompt"]}
        ]
    }

    for attempt in range(max_retries):
        start = time.monotonic()
        try:
            resp = await client.post(
                f"{OPENROUTER_BASE}/chat/completions",
                headers=headers,
                json=body,
                timeout=60.0
            )
            latency_ms = int((time.monotonic() - start) * 1000)

            if resp.status_code == 429:
                wait = 2 ** (attempt + 1)
                await asyncio.sleep(wait)
                continue

            if resp.status_code >= 500:
                await asyncio.sleep(2 ** attempt)
                continue

            resp.raise_for_status()
            data = resp.json()

            return {
                "task_id": task["id"],
                "model": model,
                "response": data["choices"][0]["message"]["content"],
                "latency_ms": latency_ms,
                "input_tokens": data.get("usage", {}).get("prompt_tokens", 0),
                "output_tokens": data.get("usage", {}).get("completion_tokens", 0),
                "cost_usd": data.get("usage", {}).get("total_cost", 0),
                "raw_response": data,
                "attempt": attempt + 1,
                "error": None
            }

        except httpx.TimeoutException:
            if attempt < max_retries - 1:
                await asyncio.sleep(2 ** attempt)
                continue
            return {
                "task_id": task["id"],
                "model": model,
                "response": None,
                "error": "timeout",
                "attempt": attempt + 1
            }

    return {
        "task_id": task["id"],
        "model": model,
        "response": None,
        "error": "max_retries_exceeded",
        "attempt": max_retries
    }


async def run_benchmark(tasks: list[dict], api_key: str,
                        concurrency_per_model: int = 3):
    """Run all tasks across all models."""

    semaphores = {m: asyncio.Semaphore(concurrency_per_model) for m in MODELS}
    results = []

    async with httpx.AsyncClient() as client:
        async def bounded_run(task, model):
            async with semaphores[model]:
                return await run_task(client, task, model, api_key)

        coros = [
            bounded_run(task, model)
            for task in tasks
            for model in MODELS
        ]
        results = await asyncio.gather(*coros)

    return results
```

## Appendix C: Assumptions Register

| ID | Assumption | Impact if Wrong | How to Validate |
|----|-----------|----------------|-----------------|
| A1 | GPT-4o as LLM judge is not biased toward GPT-4o as subject | Inflated GPT-4o scores | Human calibration + multi-judge comparison |
| A2 | Model market shares (Claude=25%, GPT=35%, Gemini=25%, Grok=15%) | Product Preference Scores shifted | Sensitivity analysis: recompute with ±10% per model |
| A3 | Platform affinity penalties are approximately correct | Over/under-correction of Gemini-Google bias | Compare to human expert rankings |
| A4 | Temperature=0 produces representative outputs | Missing important variance in recommendations | Run calibration batch at temp=0.7, compare distributions |
| A5 | OpenRouter routes to the exact models requested | Wrong model's preferences attributed | Log and verify `x-model` header on every response |
| A6 | 8 tasks per skill is sufficient for meaningful confidence intervals | CIs too wide to be useful | If CI > 0.25, add more tasks |
| A7 | Partner site logs are representative of broader traffic patterns | Traffic estimates biased toward partner demographics | Diversify partners across categories. Report per-partner estimates for transparency. |
| A8 | Agent traffic patterns are detectable via the 15 features listed | Miss sophisticated agents that mimic humans perfectly | Adversarial stress tests. Accept and report false-negative rate. |
