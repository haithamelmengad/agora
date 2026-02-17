/**
 * POST /api/cron — Weekly benchmark runner
 *
 * Triggered by Vercel Cron (Sunday 3am UTC).
 * Runs 48 tasks × 4 models = 192 OpenRouter calls,
 * extracts product mentions, computes rankings, caches results.
 *
 * Max duration: 300s (Vercel Hobby)
 */

const { getSupabase } = require("../lib/supabase");
const { runBenchmark, MODEL_SHORT } = require("../lib/openrouter");
const { TASKS } = require("../lib/tasks");
const { extractDictionary, extractLLMJudge, mergeExtractions } = require("../lib/extract");
const { computeRankings, cacheRankings } = require("../lib/compute-rankings");

module.exports = async function handler(req, res) {
  // Verify cron secret (Vercel sends this automatically for hobby plan crons)
  const authHeader = req.headers.authorization;
  const cronSecret = process.env.CRON_SECRET;

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "Missing OPENROUTER_API_KEY" });
  }

  const sb = getSupabase();
  const startTime = Date.now();
  let runId;

  try {
    // 1. Create benchmark run
    const { data: run, error: runErr } = await sb
      .from("benchmark_runs")
      .insert({
        status: "running",
        config: {
          models: Object.keys(MODEL_SHORT),
          tasks: TASKS.length,
          temperature: 0.0,
          max_tokens: 2048,
        },
      })
      .select("id")
      .single();

    if (runErr) throw new Error(`Failed to create run: ${runErr.message}`);
    runId = run.id;

    console.log(`[cron] Run ${runId} started — ${TASKS.length} tasks × 4 models = ${TASKS.length * 4} calls`);

    // 2. Run benchmark (192 OpenRouter calls with concurrency control)
    const results = await runBenchmark(apiKey, TASKS);

    const successful = results.filter((r) => r.response);
    const failed = results.filter((r) => !r.response);
    const totalCost = results.reduce((sum, r) => sum + (r.cost || 0), 0);

    console.log(`[cron] Benchmark done: ${successful.length} OK, ${failed.length} failed, $${totalCost.toFixed(4)}`);

    // 3. Save responses to Supabase
    const responseBatch = results.map((r) => ({
      run_id: runId,
      task_id: r.task_id,
      model_id: r.model,
      response_text: r.response,
      latency_ms: r.latency_ms || 0,
      tokens_in: r.tokens_in || 0,
      tokens_out: r.tokens_out || 0,
      cost_usd: r.cost || 0,
      success: !!r.response,
      error: r.error,
    }));

    // Insert in batches (Supabase has row limits)
    const batchSize = 50;
    for (let i = 0; i < responseBatch.length; i += batchSize) {
      const batch = responseBatch.slice(i, i + batchSize);
      const { error: insertErr } = await sb.from("responses").insert(batch);
      if (insertErr) console.error(`[cron] Response insert error (batch ${i}):`, insertErr.message);
    }

    // 4. Extract product mentions
    console.log(`[cron] Extracting products from ${successful.length} responses...`);

    // Get inserted response IDs
    const { data: savedResponses } = await sb
      .from("responses")
      .select("id, task_id, model_id, response_text")
      .eq("run_id", runId)
      .eq("success", true);

    let totalMentions = 0;
    const mentionBatch = [];

    for (const resp of savedResponses || []) {
      if (!resp.response_text) continue;

      // Pass 1: Dictionary extraction (instant)
      const dictResults = extractDictionary(resp.response_text);

      // Pass 2: LLM judge
      const judgeResults = await extractLLMJudge(resp.response_text, apiKey);

      // Merge
      const mentions = mergeExtractions(dictResults, judgeResults);

      for (const m of mentions) {
        mentionBatch.push({
          response_id: resp.id,
          product_id: m.product_id,
          mention_type: m.mention_type,
          position: m.position,
          confidence: m.confidence,
          source: m.source,
        });
        totalMentions++;
      }
    }

    // Insert mentions in batches
    for (let i = 0; i < mentionBatch.length; i += batchSize) {
      const batch = mentionBatch.slice(i, i + batchSize);
      const { error: mentionErr } = await sb.from("product_mentions").insert(batch);
      if (mentionErr) console.error(`[cron] Mention insert error (batch ${i}):`, mentionErr.message);
    }

    console.log(`[cron] Extracted ${totalMentions} product mentions`);

    // 5. Compute rankings
    const rankings = await computeRankings(runId);
    if (rankings) {
      await cacheRankings(runId, rankings);
      console.log(`[cron] Rankings cached: ${rankings.products.length} products`);
    }

    // 6. Mark run complete
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    await sb
      .from("benchmark_runs")
      .update({
        status: "completed",
        completed_at: new Date().toISOString(),
        total_cost: totalCost,
      })
      .eq("id", runId);

    console.log(`[cron] Run ${runId} completed in ${elapsed}s`);

    return res.status(200).json({
      success: true,
      run_id: runId,
      responses: { total: results.length, successful: successful.length, failed: failed.length },
      mentions: totalMentions,
      cost: totalCost,
      elapsed_seconds: parseFloat(elapsed),
    });
  } catch (err) {
    console.error("[cron] Fatal error:", err);

    // Mark run as failed if we have a run ID
    if (runId) {
      try {
        await sb
          .from("benchmark_runs")
          .update({ status: "failed", completed_at: new Date().toISOString() })
          .eq("id", runId);
      } catch (_) {}
    }

    return res.status(500).json({ error: err.message, run_id: runId });
  }
};
