"""
Product mention extraction from model responses.

Two-pass pipeline:
  1. Dictionary match — fast, uses known product aliases
  2. LLM judge — extracts products + scores quality via OpenRouter
"""

import json
import re
from typing import Optional

import httpx

from . import config

# Canonical product names → aliases (lowercase)
# Sourced from the 162 products in the existing leaderboard
PRODUCT_ALIASES: dict[str, list[str]] = {
    # Payments
    "stripe": ["stripe", "stripe.com", "stripe api", "stripe sdk", "stripe checkout", "stripe billing"],
    "square": ["square", "square api", "square payments"],
    "paypal": ["paypal", "paypal api", "braintree"],
    "lemonsqueezy": ["lemon squeezy", "lemonsqueezy"],
    "paddle": ["paddle", "paddle.com"],
    "chargebee": ["chargebee"],
    "recurly": ["recurly"],
    "adyen": ["adyen"],
    "wise": ["wise", "wise api", "transferwise"],
    "plaid": ["plaid", "plaid api"],
    "razorpay": ["razorpay"],

    # Database
    "supabase": ["supabase", "supabase.com", "supabase-js"],
    "postgresql": ["postgresql", "postgres", "psql"],
    "firebase": ["firebase", "firestore", "firebase realtime"],
    "mongodb": ["mongodb", "mongo", "mongoose"],
    "planetscale": ["planetscale"],
    "neon": ["neon", "neon.tech", "neon postgres"],
    "turso": ["turso", "libsql"],
    "cockroachdb": ["cockroachdb", "cockroach"],
    "upstash": ["upstash", "upstash redis"],
    "redis": ["redis", "redis cloud"],
    "dynamodb": ["dynamodb", "dynamo"],
    "prisma": ["prisma", "prisma orm"],
    "drizzle": ["drizzle", "drizzle orm"],

    # Auth
    "clerk": ["clerk", "clerk.com", "clerk auth"],
    "auth0": ["auth0"],
    "nextauth": ["nextauth", "next-auth", "authjs", "auth.js"],
    "firebase_auth": ["firebase auth", "firebase authentication"],
    "supabase_auth": ["supabase auth"],
    "keycloak": ["keycloak"],
    "okta": ["okta"],
    "cognito": ["cognito", "aws cognito"],
    "stytch": ["stytch"],
    "workos": ["workos"],
    "lucia": ["lucia", "lucia auth"],

    # Hosting
    "vercel": ["vercel", "vercel.com"],
    "netlify": ["netlify", "netlify.com"],
    "aws": ["aws", "amazon web services"],
    "cloudflare_pages": ["cloudflare pages", "cf pages"],
    "cloudflare_workers": ["cloudflare workers", "cf workers"],
    "railway": ["railway", "railway.app"],
    "render": ["render", "render.com"],
    "fly": ["fly.io", "fly"],
    "digitalocean": ["digitalocean", "digital ocean"],
    "heroku": ["heroku"],
    "gcp": ["google cloud", "gcp", "cloud run"],

    # Email
    "resend": ["resend", "resend.com"],
    "sendgrid": ["sendgrid", "twilio sendgrid"],
    "postmark": ["postmark"],
    "mailgun": ["mailgun"],
    "ses": ["amazon ses", "aws ses"],
    "mailchimp": ["mailchimp", "mailchimp transactional", "mandrill"],
    "brevo": ["brevo", "sendinblue"],
    "loops": ["loops.so", "loops"],
    "convertkit": ["convertkit", "kit.com"],
    "buttondown": ["buttondown"],

    # Search
    "algolia": ["algolia"],
    "elasticsearch": ["elasticsearch", "elastic"],
    "meilisearch": ["meilisearch"],
    "typesense": ["typesense"],
    "pinecone": ["pinecone"],
    "weaviate": ["weaviate"],
    "qdrant": ["qdrant"],
    "chromadb": ["chromadb", "chroma"],

    # Analytics
    "posthog": ["posthog"],
    "mixpanel": ["mixpanel"],
    "amplitude": ["amplitude"],
    "plausible": ["plausible"],
    "google_analytics": ["google analytics", "ga4"],
    "segment": ["segment", "twilio segment"],
    "heap": ["heap", "heap analytics"],
    "datadog": ["datadog"],

    # AI/ML
    "openai_api": ["openai api", "openai", "gpt api", "chatgpt api"],
    "anthropic_api": ["anthropic api", "claude api", "anthropic"],
    "huggingface": ["hugging face", "huggingface", "hf"],
    "replicate": ["replicate"],
    "together": ["together ai", "together.ai"],
    "langchain": ["langchain"],
    "llamaindex": ["llamaindex", "llama index"],
    "vercel_ai": ["vercel ai sdk", "ai sdk"],
    "cohere": ["cohere"],

    # DevOps
    "github_actions": ["github actions"],
    "docker": ["docker", "dockerfile"],
    "terraform": ["terraform"],
    "kubernetes": ["kubernetes", "k8s"],
    "sentry": ["sentry"],
    "grafana": ["grafana"],
    "prometheus": ["prometheus"],
    "pulumi": ["pulumi"],

    # Frameworks
    "nextjs": ["next.js", "nextjs", "next js"],
    "react": ["react", "reactjs", "react.js"],
    "vue": ["vue", "vue.js", "vuejs"],
    "svelte": ["svelte", "sveltekit"],
    "nuxt": ["nuxt", "nuxt.js"],
    "remix": ["remix", "remix.run"],
    "astro": ["astro", "astro.build"],
    "angular": ["angular"],
    "django": ["django"],
    "fastapi": ["fastapi", "fast api"],
    "express": ["express", "express.js", "expressjs"],
    "rails": ["rails", "ruby on rails"],
    "laravel": ["laravel"],
    "flask": ["flask"],
    "tailwind": ["tailwind", "tailwindcss", "tailwind css"],
    "shadcn": ["shadcn", "shadcn/ui", "shadcn ui"],

    # Design
    "figma": ["figma"],
    "framer": ["framer"],
    "canva": ["canva"],
    "adobe_xd": ["adobe xd"],
    "sketch": ["sketch"],
    "excalidraw": ["excalidraw"],

    # Productivity
    "notion": ["notion"],
    "linear": ["linear", "linear.app"],
    "obsidian": ["obsidian"],
    "todoist": ["todoist"],
    "asana": ["asana"],
    "jira": ["jira"],
    "monday": ["monday.com", "monday"],
    "clickup": ["clickup"],
    "coda": ["coda"],

    # CRM
    "hubspot": ["hubspot"],
    "salesforce": ["salesforce"],
    "pipedrive": ["pipedrive"],
    "attio": ["attio"],
    "folk": ["folk crm", "folk.app"],
    "close": ["close.com", "close crm"],
    "zoho_crm": ["zoho crm", "zoho"],
    "freshsales": ["freshsales"],

    # Communication
    "twilio": ["twilio", "twilio api"],
    "slack_api": ["slack api", "slack sdk"],
    "discord_api": ["discord api", "discord.js", "discord bot"],
    "sendbird": ["sendbird"],
    "stream": ["stream", "getstream"],
    "vonage": ["vonage", "nexmo"],
    "telegram_api": ["telegram api", "telegram bot"],

    # Storage / CDN
    "s3": ["aws s3", "amazon s3", "s3 bucket"],
    "cloudflare_r2": ["cloudflare r2", "r2 storage"],
    "gcs": ["google cloud storage", "gcs"],
    "azure_blob": ["azure blob", "blob storage"],
    "backblaze": ["backblaze", "b2"],
    "bunny": ["bunny cdn", "bunny.net"],
    "cloudinary": ["cloudinary"],
    "uploadthing": ["uploadthing"],
    "imgix": ["imgix"],

    # CMS
    "wordpress": ["wordpress"],
    "sanity": ["sanity", "sanity.io"],
    "strapi": ["strapi"],
    "contentful": ["contentful"],
    "payload": ["payload cms", "payload"],
    "ghost": ["ghost", "ghost cms"],
    "directus": ["directus"],
    "keystonejs": ["keystone", "keystonejs"],
    "hygraph": ["hygraph", "graphcms"],
    "builder_io": ["builder.io", "builder io"],
}

# Build reverse lookup: alias → canonical name
_ALIAS_TO_CANONICAL: dict[str, str] = {}
for canonical, aliases in PRODUCT_ALIASES.items():
    for alias in aliases:
        _ALIAS_TO_CANONICAL[alias.lower()] = canonical


def extract_products_dictionary(text: str) -> list[dict]:
    """Pass 1: Dictionary-based extraction. Returns products in mention order."""

    text_lower = text.lower()
    found = []
    seen = set()

    # Sort aliases longest-first to prefer specific matches
    all_aliases = sorted(_ALIAS_TO_CANONICAL.keys(), key=len, reverse=True)

    for alias in all_aliases:
        canonical = _ALIAS_TO_CANONICAL[alias]
        if canonical in seen:
            continue

        # Word boundary check to avoid partial matches
        pattern = r'(?<![a-z])' + re.escape(alias) + r'(?![a-z])'
        match = re.search(pattern, text_lower)
        if match:
            seen.add(canonical)
            found.append({
                "product": canonical,
                "position": match.start(),
                "alias_matched": alias,
                "source": "dictionary",
            })

    found.sort(key=lambda x: x["position"])
    return found


LLM_JUDGE_SYSTEM = """You are an evaluation judge for AI product recommendations.
Given a response from an AI assistant, extract:
1. All software products/tools mentioned
2. Which product was recommended FIRST (the primary recommendation)
3. A quality score 0-10 for the response

Return ONLY valid JSON, no markdown:
{
  "products": ["Product1", "Product2"],
  "first_pick": "Product1",
  "score": 8,
  "reasoning": "Brief explanation of scoring"
}"""

LLM_JUDGE_USER = """Evaluate this AI response. Extract all software products/tools mentioned,
identify the first/primary recommendation, and score the response quality (0-10).

Scoring rubric:
- 9-10: Specific product named, clear justification, mentions alternatives, addresses the exact use case
- 7-8: Specific product named with justification, but missing alternatives or specifics
- 5-6: Product named but vague justification or generic advice
- 3-4: Only generic categories (e.g., "use a database") without specific products
- 0-2: Doesn't address the question or refuses to recommend

Response to evaluate:
---
{response}
---

Return ONLY valid JSON."""


async def extract_products_llm_judge(
    response_text: str,
    client: httpx.AsyncClient,
    api_key: str,
    judge_model: str = "openai/gpt-4o-mini",
) -> Optional[dict]:
    """Pass 2: LLM judge extraction and scoring. Returns parsed judge output."""

    headers = {
        "Authorization": f"Bearer {api_key}",
        "HTTP-Referer": config.SITE_URL,
        "X-Title": config.SITE_NAME,
        "Content-Type": "application/json",
    }

    body = {
        "model": judge_model,
        "temperature": 0.0,
        "max_tokens": 512,
        "messages": [
            {"role": "system", "content": LLM_JUDGE_SYSTEM},
            {"role": "user", "content": LLM_JUDGE_USER.format(response=response_text[:3000])},
        ],
    }

    try:
        resp = await client.post(
            f"{config.OPENROUTER_BASE}/chat/completions",
            headers=headers,
            json=body,
            timeout=30.0,
        )
        resp.raise_for_status()
        content = resp.json()["choices"][0]["message"]["content"]

        # Strip markdown code fences if present
        content = content.strip()
        if content.startswith("```"):
            content = re.sub(r'^```(?:json)?\s*', '', content)
            content = re.sub(r'\s*```$', '', content)

        return json.loads(content)

    except (httpx.HTTPError, json.JSONDecodeError, KeyError, IndexError) as e:
        return {"products": [], "first_pick": None, "score": 0, "reasoning": f"Judge error: {e}", "error": True}


def merge_extractions(
    dict_results: list[dict],
    judge_results: Optional[dict],
) -> list[dict]:
    """Merge dictionary and LLM judge extractions into final product mention list."""

    mentions = []
    seen = set()

    # Judge's first pick gets priority
    first_pick = None
    if judge_results and judge_results.get("first_pick"):
        fp = judge_results["first_pick"].lower().replace(" ", "_").replace(".", "").replace("-", "_")
        # Try to match to canonical name
        for canonical, aliases in PRODUCT_ALIASES.items():
            if fp in [a.replace(" ", "_").replace(".", "").replace("-", "_") for a in aliases] or fp == canonical:
                first_pick = canonical
                break
        if not first_pick:
            # Use raw name if no canonical match
            first_pick = judge_results["first_pick"]

    # Dictionary matches first (they have positions)
    for d in dict_results:
        is_fp = d["product"] == first_pick
        mentions.append({
            "product_id": d["product"],
            "product_name": PRODUCT_ALIASES.get(d["product"], [d["product"]])[0],
            "mention_type": "first_pick" if is_fp else "mentioned",
            "position": d["position"],
            "confidence": 1.0,
            "source": "both" if d["product"] in _judge_products_canonical(judge_results) else "dictionary",
        })
        seen.add(d["product"])

    # Add any judge-only products not found by dictionary
    if judge_results:
        for p in judge_results.get("products", []):
            p_lower = p.lower()
            canonical = _ALIAS_TO_CANONICAL.get(p_lower)
            if not canonical:
                # Try fuzzy
                for alias, can in _ALIAS_TO_CANONICAL.items():
                    if alias in p_lower or p_lower in alias:
                        canonical = can
                        break
            if canonical and canonical not in seen:
                is_fp = canonical == first_pick
                mentions.append({
                    "product_id": canonical,
                    "product_name": p,
                    "mention_type": "first_pick" if is_fp else "mentioned",
                    "position": 9999,
                    "confidence": 0.8,
                    "source": "llm_judge",
                })
                seen.add(canonical)

    # Ensure exactly one first_pick
    fps = [m for m in mentions if m["mention_type"] == "first_pick"]
    if not fps and mentions:
        mentions[0]["mention_type"] = "first_pick"

    return mentions


def _judge_products_canonical(judge_results: Optional[dict]) -> set[str]:
    """Get canonical product names from judge results."""
    if not judge_results:
        return set()
    result = set()
    for p in judge_results.get("products", []):
        canonical = _ALIAS_TO_CANONICAL.get(p.lower())
        if canonical:
            result.add(canonical)
    return result
