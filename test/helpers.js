/**
 * Shared test helpers — mock factories for Vercel req/res, fetch, and Supabase.
 * Not a test file (no .test.js suffix).
 */

/** Create a mock Vercel request object */
function mockReq(overrides = {}) {
  return { method: "GET", headers: {}, ...overrides };
}

/** Create a mock Vercel response object */
function mockRes() {
  const res = { headers: {}, statusCode: null, body: null };
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (data) => {
    res.body = data;
    return res;
  };
  res.setHeader = (k, v) => {
    res.headers[k] = v;
  };
  return res;
}

/**
 * Replace global.fetch with a mock that returns queued responses.
 * Returns a restore function + call log.
 *
 * Usage:
 *   const { restore, calls } = mockFetch([
 *     { status: 200, body: { choices: [...] } },
 *     { status: 429, body: {} },
 *   ]);
 *   // ... run code that calls fetch ...
 *   restore();
 */
function mockFetch(responses) {
  const original = global.fetch;
  let callIndex = 0;
  const calls = [];

  global.fetch = async (url, options) => {
    calls.push({ url, options });
    const resp = responses[Math.min(callIndex, responses.length - 1)];
    callIndex++;

    const headers = new Map(Object.entries(resp.headers || {}));
    return {
      ok: resp.status >= 200 && resp.status < 300,
      status: resp.status,
      headers: {
        get: (k) => headers.get(k) || null,
      },
      json: async () => resp.body,
      text: async () => JSON.stringify(resp.body),
    };
  };

  return {
    restore: () => {
      global.fetch = original;
    },
    calls,
  };
}

/**
 * Create a chainable mock Supabase client.
 * Pass table data as { tableName: { data: [...], error: null } }.
 */
function mockSupabase(tableData = {}) {
  function makeChain(tableName) {
    const defaults = tableData[tableName] || { data: [], error: null };
    let currentData = defaults.data;
    let currentError = defaults.error;

    const chain = {
      select: () => chain,
      insert: (rows) => {
        // For insert, return the inserted data or use selectReturn
        chain._insertedRows = rows;
        return chain;
      },
      upsert: () => chain,
      update: () => chain,
      delete: () => chain,
      eq: (col, val) => {
        if (Array.isArray(currentData)) {
          currentData = currentData.filter((r) => r[col] === val);
        }
        return chain;
      },
      in: (col, vals) => {
        if (Array.isArray(currentData)) {
          currentData = currentData.filter((r) => vals.includes(r[col]));
        }
        return chain;
      },
      order: () => chain,
      limit: () => chain,
      single: () => {
        const d = Array.isArray(currentData) ? currentData[0] || null : currentData;
        return { data: d, error: currentError };
      },
      then: undefined, // Make it thenable for await
    };

    // Make chain awaitable — returns { data, error }
    chain.then = (resolve) => {
      resolve({ data: currentData, error: currentError });
    };

    return chain;
  }

  return {
    from: (tableName) => makeChain(tableName),
  };
}

module.exports = { mockReq, mockRes, mockFetch, mockSupabase };
