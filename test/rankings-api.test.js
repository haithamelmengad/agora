const { describe, it, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const { mockReq, mockRes, mockSupabase } = require("./helpers");

describe("GET /api/rankings", () => {
  let handler;

  beforeEach(() => {
    // Clear module caches for fresh mock injection
    delete require.cache[require.resolve("../api/rankings")];
    delete require.cache[require.resolve("../lib/compute-rankings")];
    delete require.cache[require.resolve("../lib/supabase")];
  });

  function setupHandler(cachedData) {
    const supabasePath = require.resolve("../lib/supabase");
    const chain = {
      select: () => chain,
      order: () => chain,
      limit: () => chain,
      single: () => ({
        data: cachedData ? { rankings: cachedData, computed_at: "2026-02-16T00:00:00Z" } : null,
        error: cachedData ? null : { message: "not found" },
      }),
    };
    require.cache[supabasePath] = {
      id: supabasePath,
      filename: supabasePath,
      loaded: true,
      exports: { getSupabase: () => ({ from: () => chain }) },
    };
    return require("../api/rankings");
  }

  it("returns 405 for non-GET methods", async () => {
    handler = setupHandler(null);
    const res = mockRes();
    await handler(mockReq({ method: "POST" }), res);
    assert.equal(res.statusCode, 405);
  });

  it("returns rankings when cached data exists", async () => {
    const data = { products: [{ name: "Stripe", score: 40 }], meta: { run_id: "r1" } };
    handler = setupHandler(data);
    const res = mockRes();
    await handler(mockReq(), res);
    assert.equal(res.statusCode, 200);
    assert.ok(res.body.products);
  });

  it("returns fallback when no cached rankings", async () => {
    handler = setupHandler(null);
    const res = mockRes();
    await handler(mockReq(), res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.meta.fallback, true);
  });

  it("returns fallback on error", async () => {
    // Setup handler that throws
    const supabasePath = require.resolve("../lib/supabase");
    require.cache[supabasePath] = {
      id: supabasePath,
      filename: supabasePath,
      loaded: true,
      exports: {
        getSupabase: () => ({
          from: () => {
            throw new Error("connection failed");
          },
        }),
      },
    };
    handler = require("../api/rankings");
    const res = mockRes();
    await handler(mockReq(), res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.meta.fallback, true);
  });

  it("sets correct Cache-Control headers", async () => {
    handler = setupHandler(null);
    const res = mockRes();
    await handler(mockReq(), res);
    assert.equal(res.headers["Cache-Control"], "s-maxage=3600, stale-while-revalidate=86400");
  });

  it("sets CORS header", async () => {
    handler = setupHandler(null);
    const res = mockRes();
    await handler(mockReq(), res);
    assert.equal(res.headers["Access-Control-Allow-Origin"], "*");
  });
});
