/**
 * Compute rankings from product mentions in Supabase.
 * Aggregates first_pick (10pts) and mentioned (4pts) per model per prompt,
 * producing the same P-array format the frontend expects.
 */

const { getSupabase } = require("./supabase");

// Map model API IDs to frontend shorthand
const MODEL_KEY = {
  "anthropic/claude-sonnet-4.5": "C",
  "openai/gpt-4o": "G",
  "google/gemini-2.5-flash": "Ge",
  "x-ai/grok-3": "Gr",
};

/**
 * Compute rankings JSON from a completed benchmark run.
 * Returns the format expected by the frontend initLive().
 */
async function computeRankings(runId) {
  const sb = getSupabase();

  // Get all products (seeded)
  const { data: products } = await sb.from("products").select("*");
  const productMap = {};
  for (const p of products) {
    productMap[p.id] = p;
  }

  // Get all prompts (seeded)
  const { data: prompts } = await sb.from("prompts").select("*");
  const promptMap = {};
  for (const p of prompts) {
    promptMap[p.id] = p;
  }

  // Get all responses for this run
  const { data: responses } = await sb
    .from("responses")
    .select("id, task_id, model_id")
    .eq("run_id", runId)
    .eq("success", true);

  if (!responses || responses.length === 0) {
    return null;
  }

  // Get all product mentions for these responses
  const responseIds = responses.map((r) => r.id);

  // Supabase .in() has a limit, batch if needed
  let allMentions = [];
  const batchSize = 500;
  for (let i = 0; i < responseIds.length; i += batchSize) {
    const batch = responseIds.slice(i, i + batchSize);
    const { data: mentions } = await sb
      .from("product_mentions")
      .select("response_id, product_id, mention_type")
      .in("response_id", batch);
    if (mentions) allMentions = allMentions.concat(mentions);
  }

  // Build response lookup: response_id → { task_id, model_id }
  const responseLookup = {};
  for (const r of responses) {
    responseLookup[r.id] = { task_id: r.task_id, model_id: r.model_id };
  }

  // Build per-product scoring: { product_id: { prompt_id: { model_short: 'f'|'m'|null } } }
  // We need to map task_id → prompt_id. Tasks have IDs like dep_sel_001 which map to
  // prompts like 'pay'. We'll use category matching via the prompts table.
  // Actually, we need a task→prompt mapping. Since tasks don't directly reference prompt IDs,
  // we'll aggregate by (task_id, model) and record first_pick/mentioned per product.
  const productScores = {};

  for (const mention of allMentions) {
    const resp = responseLookup[mention.response_id];
    if (!resp) continue;

    const modelShort = MODEL_KEY[resp.model_id] || resp.model_id;
    const taskId = resp.task_id;
    const productId = mention.product_id;
    const type = mention.mention_type; // 'first_pick' or 'mentioned'

    if (!productScores[productId]) productScores[productId] = {};
    if (!productScores[productId][taskId]) productScores[productId][taskId] = {};

    // Store the mention type for this model on this task
    const current = productScores[productId][taskId][modelShort];
    if (type === "first_pick" || !current) {
      productScores[productId][taskId][modelShort] = type === "first_pick" ? "f" : "m";
    }
  }

  // Compute final rankings in the P-array format
  const rankings = [];

  for (const [productId, taskScores] of Object.entries(productScores)) {
    const product = productMap[productId];
    if (!product) continue;

    // Calculate total score
    let totalScore = 0;
    const modelTotals = { C: 0, G: 0, Ge: 0, Gr: 0 };

    // Build picks object: { taskId: { C: 'f'|'m'|null, G: ..., Ge: ..., Gr: ... } }
    const picks = {};
    for (const [taskId, models] of Object.entries(taskScores)) {
      picks[taskId] = {};
      for (const [modelKey, val] of Object.entries(models)) {
        picks[taskId][modelKey] = val;
        const pts = val === "f" ? 10 : 4;
        totalScore += pts;
        if (modelTotals[modelKey] !== undefined) modelTotals[modelKey] += pts;
      }
    }

    rankings.push({
      name: product.name,
      category: product.category,
      color: product.color,
      icon: product.icon,
      picks,
      description: product.description,
      score: totalScore,
      models: modelTotals,
    });
  }

  // Sort by score descending
  rankings.sort((a, b) => b.score - a.score);

  return {
    products: rankings,
    meta: {
      run_id: runId,
      computed_at: new Date().toISOString(),
      product_count: rankings.length,
      model_count: 4,
    },
  };
}

/**
 * Cache the computed rankings in Supabase.
 */
async function cacheRankings(runId, rankings) {
  const sb = getSupabase();
  await sb.from("cached_rankings").insert({
    run_id: runId,
    rankings,
    computed_at: new Date().toISOString(),
  });
}

/**
 * Get the latest cached rankings.
 */
async function getLatestRankings() {
  const sb = getSupabase();
  const { data, error } = await sb
    .from("cached_rankings")
    .select("rankings, computed_at")
    .order("computed_at", { ascending: false })
    .limit(1)
    .single();

  if (error || !data) return null;
  return { ...data.rankings, computed_at: data.computed_at };
}

module.exports = { computeRankings, cacheRankings, getLatestRankings };
