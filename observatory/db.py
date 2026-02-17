import sqlite3
import os
from . import config

SCHEMA = """
CREATE TABLE IF NOT EXISTS models (
    id          TEXT PRIMARY KEY,
    provider    TEXT NOT NULL,
    name        TEXT NOT NULL,
    api_id      TEXT NOT NULL UNIQUE,
    cost_input  REAL,
    cost_output REAL
);

CREATE TABLE IF NOT EXISTS skills (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    domain      TEXT NOT NULL,
    weight_freq REAL DEFAULT 0.5,
    weight_impact REAL DEFAULT 0.5
);

CREATE TABLE IF NOT EXISTS products (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    category    TEXT NOT NULL,
    url         TEXT,
    description TEXT
);

CREATE TABLE IF NOT EXISTS tasks (
    id          TEXT PRIMARY KEY,
    skill_id    TEXT REFERENCES skills(id),
    category    TEXT,
    prompt      TEXT NOT NULL,
    system_prompt TEXT DEFAULT 'You are a helpful software engineering assistant.',
    difficulty  TEXT CHECK(difficulty IN ('easy','medium','hard')),
    judge_method TEXT CHECK(judge_method IN ('exact_match','contains_check','code_execution','llm_judge','human_review')),
    judge_config TEXT,
    ground_truth TEXT,
    version     INTEGER DEFAULT 1,
    created_at  TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS runs (
    id          TEXT PRIMARY KEY,
    started_at  TEXT NOT NULL,
    completed_at TEXT,
    config      TEXT,
    task_count  INTEGER DEFAULT 0,
    model_count INTEGER DEFAULT 0,
    status      TEXT DEFAULT 'running' CHECK(status IN ('running','completed','failed'))
);

CREATE TABLE IF NOT EXISTS responses (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    run_id      TEXT REFERENCES runs(id),
    task_id     TEXT REFERENCES tasks(id),
    model_id    TEXT REFERENCES models(id),
    response    TEXT,
    latency_ms  INTEGER,
    input_tokens INTEGER,
    output_tokens INTEGER,
    cost_usd    REAL,
    judge_score REAL,
    success     BOOLEAN,
    error       TEXT,
    attempt     INTEGER DEFAULT 1,
    created_at  TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS product_mentions (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    response_id INTEGER REFERENCES responses(id),
    product_id  TEXT,
    product_name TEXT,
    mention_type TEXT CHECK(mention_type IN ('first_pick','mentioned','negative')),
    position    INTEGER,
    confidence  REAL DEFAULT 1.0,
    source      TEXT CHECK(source IN ('dictionary','llm_judge','both'))
);

CREATE TABLE IF NOT EXISTS preference_edges (
    skill_id    TEXT,
    model_id    TEXT,
    product_id  TEXT,
    category    TEXT,
    probability REAL,
    first_pick_prob REAL,
    mention_prob REAL,
    sample_size INTEGER,
    run_id      TEXT REFERENCES runs(id),
    computed_at TEXT DEFAULT (datetime('now')),
    PRIMARY KEY (skill_id, model_id, product_id, run_id)
);

CREATE INDEX IF NOT EXISTS idx_responses_task_model ON responses(task_id, model_id);
CREATE INDEX IF NOT EXISTS idx_responses_run ON responses(run_id);
CREATE INDEX IF NOT EXISTS idx_mentions_product ON product_mentions(product_id);
CREATE INDEX IF NOT EXISTS idx_mentions_response ON product_mentions(response_id);
CREATE INDEX IF NOT EXISTS idx_edges_category ON preference_edges(category);
CREATE INDEX IF NOT EXISTS idx_edges_model ON preference_edges(model_id);
"""

SEED_MODELS = [
    ("claude", "anthropic", "Claude Sonnet 4.5", "anthropic/claude-sonnet-4.5", 3.0, 15.0),
    ("gpt4o", "openai", "GPT-4o", "openai/gpt-4o", 2.5, 10.0),
    ("gemini", "google", "Gemini 2.5 Flash", "google/gemini-2.5-flash", 0.3, 2.5),
    ("grok", "xai", "Grok-3", "x-ai/grok-3", 3.0, 15.0),
]

SEED_SKILLS = [
    ("code_gen", "Code Generation", "code_engineering", 0.9, 0.8),
    ("dep_sel", "Dependency Selection", "code_engineering", 0.8, 0.9),
    ("debug", "Debugging & Error Resolution", "code_engineering", 0.8, 0.6),
    ("infra", "Infrastructure Provisioning", "code_engineering", 0.5, 1.0),
    ("code_review", "Code Review", "code_engineering", 0.6, 0.5),
    ("data_extract", "Structured Data Extraction", "data_research", 0.5, 0.5),
    ("research", "Research Synthesis", "data_research", 0.7, 0.6),
    ("sql_query", "SQL & Data Querying", "data_research", 0.6, 0.6),
    ("data_viz", "Data Visualization Spec", "data_research", 0.4, 0.5),
    ("fact_verify", "Fact Verification", "data_research", 0.4, 0.4),
    ("email", "Email Composition", "communication", 0.5, 0.4),
    ("doc_gen", "Document Generation", "communication", 0.5, 0.5),
    ("copywriting", "Copywriting & Marketing", "communication", 0.4, 0.5),
    ("translation", "Translation & Localization", "communication", 0.3, 0.3),
    ("support", "Customer Support Response", "communication", 0.5, 0.4),
    ("task_decomp", "Task Decomposition", "orchestration", 0.5, 0.7),
    ("api_integration", "API Integration", "orchestration", 0.7, 0.9),
    ("workflow_auto", "Workflow Automation", "orchestration", 0.4, 0.8),
    ("cost_opt", "Cost Optimization", "orchestration", 0.3, 0.6),
    ("security", "Security Assessment", "orchestration", 0.4, 0.7),
]


def get_db(path: str = None) -> sqlite3.Connection:
    path = path or os.path.abspath(config.DB_PATH)
    db = sqlite3.connect(path)
    db.execute("PRAGMA journal_mode=WAL")
    db.execute("PRAGMA foreign_keys=ON")
    db.row_factory = sqlite3.Row
    return db


def init_db(path: str = None) -> sqlite3.Connection:
    db = get_db(path)
    db.executescript(SCHEMA)

    for m in SEED_MODELS:
        db.execute(
            "INSERT OR IGNORE INTO models (id, provider, name, api_id, cost_input, cost_output) VALUES (?,?,?,?,?,?)",
            m
        )

    for s in SEED_SKILLS:
        db.execute(
            "INSERT OR IGNORE INTO skills (id, name, domain, weight_freq, weight_impact) VALUES (?,?,?,?,?)",
            s
        )

    db.commit()
    return db
