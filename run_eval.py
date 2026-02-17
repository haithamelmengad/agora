#!/usr/bin/env python3
"""
Agentic Commerce Observatory — Benchmark Runner

Usage:
    # Full run (all tasks × all models)
    OPENROUTER_API_KEY=sk-or-... python3 run_eval.py

    # Dry run (1 task × 1 model, to test connectivity)
    OPENROUTER_API_KEY=sk-or-... python3 run_eval.py --dry-run

    # Specific models only
    OPENROUTER_API_KEY=sk-or-... python3 run_eval.py --models claude,gpt4o

    # Specific skill only
    OPENROUTER_API_KEY=sk-or-... python3 run_eval.py --skill dep_sel

    # Skip LLM judge (dictionary extraction only, saves ~$0.10)
    OPENROUTER_API_KEY=sk-or-... python3 run_eval.py --no-judge
"""

import argparse
import asyncio
import json
import os
import sys
import glob

import httpx

from observatory import config
from observatory.db import init_db, get_db
from observatory.runner import OpenRouterRunner, save_results, create_run, complete_run
from observatory.extract import (
    extract_products_dictionary,
    extract_products_llm_judge,
    merge_extractions,
)

MODEL_ALIASES = {
    "claude": "anthropic/claude-sonnet-4.5",
    "gpt4o": "openai/gpt-4o",
    "gemini": "google/gemini-2.5-flash",
    "grok": "x-ai/grok-3",
}


def load_tasks(tasks_dir: str, skill_filter: str = None) -> list[dict]:
    """Load tasks from JSON files in the tasks directory."""

    tasks = []
    pattern = os.path.join(tasks_dir, "*.json")

    for path in sorted(glob.glob(pattern)):
        with open(path) as f:
            data = json.load(f)

        # File can be a single task or array of tasks
        if isinstance(data, list):
            tasks.extend(data)
        else:
            tasks.append(data)

    if skill_filter:
        tasks = [t for t in tasks if t.get("skill") == skill_filter]

    print(f"Loaded {len(tasks)} tasks from {tasks_dir}")
    if skill_filter:
        print(f"  (filtered to skill: {skill_filter})")

    return tasks


def seed_tasks_to_db(db_path: str, tasks: list[dict]):
    """Insert tasks into the database."""

    db = get_db(db_path)
    for t in tasks:
        db.execute(
            """INSERT OR REPLACE INTO tasks
               (id, skill_id, category, prompt, system_prompt, difficulty,
                judge_method, judge_config, ground_truth, version)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                t["id"],
                t.get("skill"),
                t.get("category"),
                t["prompt"],
                t.get("system_prompt", "You are a helpful software engineering assistant."),
                t.get("metadata", {}).get("difficulty", "medium"),
                t.get("judge_method", "llm_judge"),
                json.dumps(t.get("judge_config", {})),
                json.dumps(t.get("ground_truth", {})),
                t.get("metadata", {}).get("version", 1),
            ),
        )
    db.commit()
    db.close()


async def run_extraction(
    results,
    api_key: str,
    db_path: str,
    run_id: str,
    use_judge: bool = True,
    judge_model: str = "openai/gpt-4o-mini",
):
    """Run product extraction on all successful responses."""

    db = get_db(db_path)
    successful = [r for r in results if r.ok]
    print(f"\nExtracting products from {len(successful)} responses...")

    # Get response IDs from DB (just inserted)
    response_rows = db.execute(
        "SELECT id, task_id, model_id, response FROM responses WHERE run_id = ? AND success = 1",
        (run_id,),
    ).fetchall()

    total_mentions = 0

    async with httpx.AsyncClient() as client:
        for row in response_rows:
            resp_id, task_id, model_id, response_text = row["id"], row["task_id"], row["model_id"], row["response"]
            if not response_text:
                continue

            # Pass 1: Dictionary extraction
            dict_results = extract_products_dictionary(response_text)

            # Pass 2: LLM judge (optional)
            judge_results = None
            if use_judge:
                judge_results = await extract_products_llm_judge(
                    response_text, client, api_key, judge_model
                )
                # Update judge score
                if judge_results and "score" in judge_results:
                    db.execute(
                        "UPDATE responses SET judge_score = ? WHERE id = ?",
                        (judge_results["score"], resp_id),
                    )

            # Merge and save
            mentions = merge_extractions(dict_results, judge_results)

            for m in mentions:
                db.execute(
                    """INSERT INTO product_mentions
                       (response_id, product_id, product_name, mention_type,
                        position, confidence, source)
                       VALUES (?, ?, ?, ?, ?, ?, ?)""",
                    (
                        resp_id, m["product_id"], m["product_name"],
                        m["mention_type"], m["position"], m["confidence"], m["source"],
                    ),
                )
                total_mentions += 1

    db.commit()
    db.close()
    print(f"  Extracted {total_mentions} product mentions total")


def compute_preference_edges(db_path: str, run_id: str):
    """Compute preference probabilities from product mentions."""

    db = get_db(db_path)

    # Get all (skill, model) pairs in this run
    pairs = db.execute("""
        SELECT DISTINCT t.skill_id, r.model_id
        FROM responses r
        JOIN tasks t ON r.task_id = t.id
        WHERE r.run_id = ? AND r.success = 1
    """, (run_id,)).fetchall()

    edge_count = 0

    for skill_id, model_id in pairs:
        # Count total tasks for this (skill, model)
        n_tasks = db.execute("""
            SELECT COUNT(*) FROM responses r
            JOIN tasks t ON r.task_id = t.id
            WHERE r.run_id = ? AND t.skill_id = ? AND r.model_id = ? AND r.success = 1
        """, (run_id, skill_id, model_id)).fetchone()[0]

        if n_tasks == 0:
            continue

        # Get response IDs
        response_ids = [row[0] for row in db.execute("""
            SELECT r.id FROM responses r
            JOIN tasks t ON r.task_id = t.id
            WHERE r.run_id = ? AND t.skill_id = ? AND r.model_id = ? AND r.success = 1
        """, (run_id, skill_id, model_id)).fetchall()]

        placeholders = ",".join("?" * len(response_ids))

        # Aggregate product mentions
        mentions = db.execute(f"""
            SELECT pm.product_id,
                   COUNT(*) as mention_count,
                   SUM(CASE WHEN pm.mention_type = 'first_pick' THEN 1 ELSE 0 END) as fp_count,
                   p.category
            FROM product_mentions pm
            LEFT JOIN products p ON pm.product_id = p.id
            WHERE pm.response_id IN ({placeholders})
            GROUP BY pm.product_id
        """, response_ids).fetchall()

        for row in mentions:
            product_id = row["product_id"]
            mention_count = row["mention_count"]
            fp_count = row["fp_count"]
            category = row["category"]  # May be None if product not in DB

            db.execute("""
                INSERT OR REPLACE INTO preference_edges
                (skill_id, model_id, product_id, category,
                 probability, first_pick_prob, mention_prob, sample_size, run_id)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                skill_id, model_id, product_id, category,
                mention_count / n_tasks,
                fp_count / n_tasks,
                mention_count / n_tasks,
                n_tasks, run_id,
            ))
            edge_count += 1

    db.commit()
    db.close()
    print(f"  Computed {edge_count} preference edges")


def print_summary(db_path: str, run_id: str):
    """Print a human-readable summary of the run results."""

    db = get_db(db_path)

    print(f"\n{'='*70}")
    print(f"  RESULTS SUMMARY — Run {run_id}")
    print(f"{'='*70}")

    # Per-model stats
    models = db.execute("""
        SELECT model_id,
               COUNT(*) as total,
               SUM(success) as succeeded,
               AVG(latency_ms) as avg_latency,
               SUM(cost_usd) as total_cost,
               AVG(judge_score) as avg_score
        FROM responses WHERE run_id = ?
        GROUP BY model_id
    """, (run_id,)).fetchall()

    print(f"\n  {'Model':<12} {'OK':>4} {'Fail':>5} {'Avg ms':>8} {'Cost':>8} {'Avg Score':>10}")
    print(f"  {'-'*12} {'-'*4} {'-'*5} {'-'*8} {'-'*8} {'-'*10}")

    for m in models:
        failed = m["total"] - (m["succeeded"] or 0)
        avg_score = f"{m['avg_score']:.1f}" if m["avg_score"] else "—"
        print(
            f"  {m['model_id']:<12} {m['succeeded'] or 0:>4} {failed:>5} "
            f"{m['avg_latency'] or 0:>7.0f}ms ${m['total_cost'] or 0:>7.4f} {avg_score:>10}"
        )

    # Top products by first-pick count
    top = db.execute("""
        SELECT pm.product_id, pm.mention_type,
               r.model_id,
               COUNT(*) as cnt
        FROM product_mentions pm
        JOIN responses r ON pm.response_id = r.id
        WHERE r.run_id = ? AND pm.mention_type = 'first_pick'
        GROUP BY pm.product_id
        ORDER BY cnt DESC
        LIMIT 15
    """, (run_id,)).fetchall()

    if top:
        print(f"\n  Top 15 Products by First-Pick Count:")
        print(f"  {'Product':<25} {'First Picks':>12}")
        print(f"  {'-'*25} {'-'*12}")
        for t in top:
            print(f"  {t['product_id']:<25} {t['cnt']:>12}")

    # Per-skill preference leaders
    edges = db.execute("""
        SELECT skill_id, model_id, product_id, first_pick_prob
        FROM preference_edges
        WHERE run_id = ? AND first_pick_prob > 0
        ORDER BY skill_id, model_id, first_pick_prob DESC
    """, (run_id,)).fetchall()

    if edges:
        print(f"\n  Skill → Model → Top Pick:")
        print(f"  {'Skill':<18} {'Model':<10} {'Product':<20} {'P(1st)':>8}")
        print(f"  {'-'*18} {'-'*10} {'-'*20} {'-'*8}")

        current_skill = None
        for e in edges:
            if e["skill_id"] != current_skill:
                current_skill = e["skill_id"]
                # Only show top pick per (skill, model)
                print(
                    f"  {e['skill_id']:<18} {e['model_id']:<10} "
                    f"{e['product_id']:<20} {e['first_pick_prob']:>7.0%}"
                )

    db.close()
    print(f"\n{'='*70}")
    print(f"  Database: {os.path.abspath(db_path)}")
    print(f"{'='*70}\n")


async def main():
    parser = argparse.ArgumentParser(description="Agentic Commerce Observatory — Benchmark Runner")
    parser.add_argument("--dry-run", action="store_true", help="Run 1 task × 1 model only")
    parser.add_argument("--models", type=str, help="Comma-separated model aliases: claude,gpt4o,gemini,grok")
    parser.add_argument("--skill", type=str, help="Run only tasks for this skill")
    parser.add_argument("--no-judge", action="store_true", help="Skip LLM judge (dictionary extraction only)")
    parser.add_argument("--judge-model", type=str, default="openai/gpt-4o-mini", help="Model for LLM judge")
    parser.add_argument("--tasks-dir", type=str, default=None, help="Path to tasks directory")
    parser.add_argument("--db", type=str, default=None, help="Path to SQLite database")
    parser.add_argument("--api-key", type=str, default=None, help="OpenRouter API key")
    args = parser.parse_args()

    api_key = args.api_key or config.OPENROUTER_API_KEY
    if not api_key:
        print("Error: Set OPENROUTER_API_KEY env var or pass --api-key")
        sys.exit(1)

    db_path = args.db or os.path.abspath(config.DB_PATH)
    tasks_dir = args.tasks_dir or os.path.abspath(config.TASKS_DIR)

    # Resolve models
    models = config.MODELS
    if args.models:
        models = []
        for alias in args.models.split(","):
            alias = alias.strip()
            if alias in MODEL_ALIASES:
                models.append(MODEL_ALIASES[alias])
            else:
                models.append(alias)

    # Init DB
    print(f"Database: {db_path}")
    db = init_db(db_path)
    db.close()

    # Load tasks
    tasks = load_tasks(tasks_dir, skill_filter=args.skill)
    if not tasks:
        print(f"No tasks found in {tasks_dir}")
        print(f"Generate tasks first with: python3 generate_tasks.py")
        sys.exit(1)

    # Seed tasks to DB
    seed_tasks_to_db(db_path, tasks)

    # Dry run: just 1 task × 1 model
    if args.dry_run:
        tasks = tasks[:1]
        models = models[:1]
        print(f"\n  DRY RUN: 1 task × 1 model")

    # Create run
    run_id = create_run(db_path, tasks, models)
    print(f"Run ID: {run_id}")

    # Execute benchmark
    runner = OpenRouterRunner(api_key=api_key, models=models)

    try:
        results = await runner.run_benchmark(tasks, models)
        save_results(db_path, run_id, results)

        # Extract products
        await run_extraction(
            results, api_key, db_path, run_id,
            use_judge=not args.no_judge,
            judge_model=args.judge_model,
        )

        # Compute preference edges
        compute_preference_edges(db_path, run_id)

        # Mark complete
        complete_run(db_path, run_id, "completed")

        # Print summary
        print_summary(db_path, run_id)

    except KeyboardInterrupt:
        print("\nInterrupted. Saving partial results...")
        complete_run(db_path, run_id, "failed")
        sys.exit(1)
    except Exception as e:
        print(f"\nError: {e}")
        complete_run(db_path, run_id, "failed")
        raise


if __name__ == "__main__":
    asyncio.run(main())
