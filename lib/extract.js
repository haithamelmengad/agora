/**
 * Product mention extraction — port of observatory/extract.py
 * Two-pass pipeline: dictionary match + LLM judge
 */

const { PRODUCT_ALIASES, ALIAS_TO_CANONICAL } = require("./product-aliases");

/**
 * Pass 1: Dictionary-based extraction. Returns products in mention order.
 */
function extractDictionary(text) {
  const textLower = text.toLowerCase();
  const found = [];
  const seen = new Set();

  // Sort aliases longest-first to prefer specific matches
  const allAliases = Object.keys(ALIAS_TO_CANONICAL).sort((a, b) => b.length - a.length);

  for (const alias of allAliases) {
    const canonical = ALIAS_TO_CANONICAL[alias];
    if (seen.has(canonical)) continue;

    // Word boundary check
    const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(`(?<![a-z])${escaped}(?![a-z])`);
    const match = textLower.match(pattern);

    if (match) {
      seen.add(canonical);
      found.push({
        product: canonical,
        position: match.index,
        alias_matched: alias,
        source: "dictionary",
      });
    }
  }

  found.sort((a, b) => a.position - b.position);
  return found;
}

const LLM_JUDGE_SYSTEM = `You are an evaluation judge for AI product recommendations.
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
}`;

const LLM_JUDGE_USER = `Evaluate this AI response. Extract all software products/tools mentioned,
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

Return ONLY valid JSON.`;

/**
 * Pass 2: LLM judge extraction via OpenRouter.
 */
async function extractLLMJudge(responseText, apiKey, judgeModel = "openai/gpt-4o-mini") {
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    "HTTP-Referer": "https://aiproductindex.com",
    "X-Title": "AI Product Index",
    "Content-Type": "application/json",
  };

  const body = {
    model: judgeModel,
    temperature: 0.0,
    max_tokens: 512,
    messages: [
      { role: "system", content: LLM_JUDGE_SYSTEM },
      { role: "user", content: LLM_JUDGE_USER.replace("{response}", responseText.slice(0, 3000)) },
    ],
  };

  try {
    const resp = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });

    if (!resp.ok) {
      return { products: [], first_pick: null, score: 0, reasoning: `HTTP ${resp.status}`, error: true };
    }

    const data = await resp.json();
    let content = data.choices[0].message.content.trim();

    // Strip markdown code fences
    if (content.startsWith("```")) {
      content = content.replace(/^```(?:json)?\s*/, "").replace(/\s*```$/, "");
    }

    return JSON.parse(content);
  } catch (err) {
    return { products: [], first_pick: null, score: 0, reasoning: `Judge error: ${err.message}`, error: true };
  }
}

/**
 * Get canonical product names from judge results.
 */
function judgeProductsCanonical(judgeResults) {
  if (!judgeResults) return new Set();
  const result = new Set();
  for (const p of judgeResults.products || []) {
    const canonical = ALIAS_TO_CANONICAL[p.toLowerCase()];
    if (canonical) result.add(canonical);
  }
  return result;
}

/**
 * Merge dictionary and LLM judge extractions.
 */
function mergeExtractions(dictResults, judgeResults) {
  const mentions = [];
  const seen = new Set();

  // Determine first pick from judge
  let firstPick = null;
  if (judgeResults && judgeResults.first_pick) {
    const fp = judgeResults.first_pick.toLowerCase().replace(/[ .]/g, "_").replace(/-/g, "_");
    for (const [canonical, aliases] of Object.entries(PRODUCT_ALIASES)) {
      const normalizedAliases = aliases.map((a) => a.replace(/[ .]/g, "_").replace(/-/g, "_"));
      if (normalizedAliases.includes(fp) || fp === canonical) {
        firstPick = canonical;
        break;
      }
    }
    if (!firstPick) firstPick = judgeResults.first_pick;
  }

  const judgeCanonical = judgeProductsCanonical(judgeResults);

  // Dictionary matches first
  for (const d of dictResults) {
    const isFp = d.product === firstPick;
    mentions.push({
      product_id: d.product,
      product_name: (PRODUCT_ALIASES[d.product] || [d.product])[0],
      mention_type: isFp ? "first_pick" : "mentioned",
      position: d.position,
      confidence: 1.0,
      source: judgeCanonical.has(d.product) ? "both" : "dictionary",
    });
    seen.add(d.product);
  }

  // Judge-only products
  if (judgeResults) {
    for (const p of judgeResults.products || []) {
      const pLower = p.toLowerCase();
      let canonical = ALIAS_TO_CANONICAL[pLower];
      if (!canonical) {
        // Fuzzy match
        for (const [alias, can] of Object.entries(ALIAS_TO_CANONICAL)) {
          if (alias.includes(pLower) || pLower.includes(alias)) {
            canonical = can;
            break;
          }
        }
      }
      if (canonical && !seen.has(canonical)) {
        const isFp = canonical === firstPick;
        mentions.push({
          product_id: canonical,
          product_name: p,
          mention_type: isFp ? "first_pick" : "mentioned",
          position: 9999,
          confidence: 0.8,
          source: "llm_judge",
        });
        seen.add(canonical);
      }
    }
  }

  // Ensure exactly one first_pick
  const fps = mentions.filter((m) => m.mention_type === "first_pick");
  if (fps.length === 0 && mentions.length > 0) {
    mentions[0].mention_type = "first_pick";
  }

  return mentions;
}

module.exports = { extractDictionary, extractLLMJudge, mergeExtractions };
