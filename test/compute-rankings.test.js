const { describe, it, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const { mockSupabase } = require("./helpers");

// Override supabase module before requiring compute-rankings
const supabasePath = require.resolve("../lib/supabase");

describe("computeRankings()", () => {
  let computeRankings;

  beforeEach(() => {
    // Clear module cache to allow fresh mock injection per test
    delete require.cache[require.resolve("../lib/compute-rankings")];
    delete require.cache[supabasePath];
  });

  function setup(tableData) {
    require.cache[supabasePath] = {
      id: supabasePath,
      filename: supabasePath,
      loaded: true,
      exports: { getSupabase: () => mockSupabase(tableData) },
    };
    return require("../lib/compute-rankings");
  }

  it("returns null when no responses exist", async () => {
    const mod = setup({
      products: { data: [{ id: "stripe", name: "Stripe", category: "payments", color: "#635bff", icon: "S", description: "Payments" }], error: null },
      prompts: { data: [], error: null },
      responses: { data: [], error: null },
    });
    const result = await mod.computeRankings("run-1");
    assert.equal(result, null);
  });

  it("computes correct scores: first_pick = 10pts", async () => {
    const mod = setup({
      products: { data: [{ id: "stripe", name: "Stripe", category: "payments", color: "#635bff", icon: "S", description: "Payments" }], error: null },
      prompts: { data: [{ id: "pay", text: "What payment?", category: "payments" }], error: null },
      responses: { data: [{ id: 1, task_id: "dep_sel_001", model_id: "anthropic/claude-sonnet-4.5", run_id: "run-1", success: true }], error: null },
      product_mentions: { data: [{ response_id: 1, product_id: "stripe", mention_type: "first_pick" }], error: null },
    });
    const result = await mod.computeRankings("run-1");
    assert.ok(result);
    assert.ok(result.products.length > 0);
    const stripe = result.products.find((p) => p.name === "Stripe");
    assert.ok(stripe);
    assert.equal(stripe.score, 10);
  });

  it("sorts products by score descending", async () => {
    const mod = setup({
      products: {
        data: [
          { id: "stripe", name: "Stripe", category: "payments", color: "#635bff", icon: "S", description: "Payments" },
          { id: "paypal", name: "PayPal", category: "payments", color: "#003087", icon: "PP", description: "Payments" },
        ],
        error: null,
      },
      prompts: { data: [], error: null },
      responses: {
        data: [
          { id: 1, task_id: "t1", model_id: "anthropic/claude-sonnet-4.5", run_id: "run-1", success: true },
          { id: 2, task_id: "t1", model_id: "openai/gpt-4o", run_id: "run-1", success: true },
        ],
        error: null,
      },
      product_mentions: {
        data: [
          { response_id: 1, product_id: "stripe", mention_type: "first_pick" },
          { response_id: 2, product_id: "stripe", mention_type: "first_pick" },
          { response_id: 1, product_id: "paypal", mention_type: "mentioned" },
        ],
        error: null,
      },
    });
    const result = await mod.computeRankings("run-1");
    assert.ok(result.products.length >= 2);
    assert.ok(result.products[0].score >= result.products[1].score);
  });

  it("maps model IDs to short keys (C, G, Ge, Gr)", async () => {
    const mod = setup({
      products: { data: [{ id: "stripe", name: "Stripe", category: "payments", color: "#635bff", icon: "S", description: "Payments" }], error: null },
      prompts: { data: [], error: null },
      responses: { data: [{ id: 1, task_id: "t1", model_id: "anthropic/claude-sonnet-4.5", run_id: "run-1", success: true }], error: null },
      product_mentions: { data: [{ response_id: 1, product_id: "stripe", mention_type: "first_pick" }], error: null },
    });
    const result = await mod.computeRankings("run-1");
    const stripe = result.products[0];
    assert.ok("C" in stripe.models);
    assert.equal(stripe.models.C, 10);
  });

  it("returns correct meta object shape", async () => {
    const mod = setup({
      products: { data: [{ id: "stripe", name: "Stripe", category: "payments", color: "#635bff", icon: "S", description: "Payments" }], error: null },
      prompts: { data: [], error: null },
      responses: { data: [{ id: 1, task_id: "t1", model_id: "openai/gpt-4o", run_id: "run-1", success: true }], error: null },
      product_mentions: { data: [{ response_id: 1, product_id: "stripe", mention_type: "mentioned" }], error: null },
    });
    const result = await mod.computeRankings("run-1");
    assert.ok(result.meta);
    assert.equal(result.meta.run_id, "run-1");
    assert.ok(result.meta.computed_at);
    assert.equal(result.meta.model_count, 4);
    assert.ok(typeof result.meta.product_count === "number");
  });
});

describe("getLatestRankings()", () => {
  beforeEach(() => {
    delete require.cache[require.resolve("../lib/compute-rankings")];
    delete require.cache[require.resolve("../lib/supabase")];
  });

  it("returns null when no cached rankings exist", async () => {
    const supabasePath = require.resolve("../lib/supabase");
    require.cache[supabasePath] = {
      id: supabasePath,
      filename: supabasePath,
      loaded: true,
      exports: {
        getSupabase: () => mockSupabase({
          cached_rankings: { data: null, error: { message: "not found" } },
        }),
      },
    };
    const { getLatestRankings } = require("../lib/compute-rankings");
    const result = await getLatestRankings();
    assert.equal(result, null);
  });

  it("returns rankings data when cache exists", async () => {
    const supabasePath = require.resolve("../lib/supabase");
    const rankingsData = { products: [{ name: "Stripe", score: 40 }], meta: { run_id: "r1" } };
    require.cache[supabasePath] = {
      id: supabasePath,
      filename: supabasePath,
      loaded: true,
      exports: {
        getSupabase: () => {
          // Need to handle the chained .single() call
          const chain = {
            select: () => chain,
            order: () => chain,
            limit: () => chain,
            single: () => ({ data: { rankings: rankingsData, computed_at: "2026-02-16T00:00:00Z" }, error: null }),
          };
          return { from: () => chain };
        },
      },
    };
    const { getLatestRankings } = require("../lib/compute-rankings");
    const result = await getLatestRankings();
    assert.ok(result);
    assert.ok(result.products);
  });
});
