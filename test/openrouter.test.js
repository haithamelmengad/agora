const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { mockFetch } = require("./helpers");

// We need to require openrouter after setting up fetch mocks in some tests,
// but the module caches fine since it doesn't call fetch at import time.
const { callModel, runTask } = require("../lib/openrouter");

describe("callModel()", () => {
  let restore;

  afterEach(() => {
    if (restore) restore();
  });

  it("sends correct headers and body to OpenRouter", async () => {
    const mock = mockFetch([
      {
        status: 200,
        body: {
          choices: [{ message: { content: "Use Stripe" } }],
          usage: { prompt_tokens: 10, completion_tokens: 20, total_cost: 0.001 },
        },
      },
    ]);
    restore = mock.restore;

    await callModel("test-key", "openai/gpt-4o", [{ role: "user", content: "test" }]);

    assert.equal(mock.calls.length, 1);
    const opts = JSON.parse(mock.calls[0].options.body);
    assert.equal(opts.model, "openai/gpt-4o");
    assert.equal(opts.temperature, 0.0);
    assert.equal(opts.max_tokens, 2048);

    const headers = mock.calls[0].options.headers;
    assert.equal(headers.Authorization, "Bearer test-key");
  });

  it("returns parsed response on success", async () => {
    const mock = mockFetch([
      {
        status: 200,
        body: {
          choices: [{ message: { content: "Use Stripe for payments" } }],
          usage: { prompt_tokens: 10, completion_tokens: 20, total_cost: 0.002 },
        },
      },
    ]);
    restore = mock.restore;

    const result = await callModel("test-key", "openai/gpt-4o", [{ role: "user", content: "test" }]);
    assert.equal(result.response, "Use Stripe for payments");
    assert.equal(result.tokens_in, 10);
    assert.equal(result.tokens_out, 20);
    assert.equal(result.error, null);
  });

  it("retries on 429 rate limit", async () => {
    const mock = mockFetch([
      { status: 429, body: {}, headers: { "retry-after": "1" } },
      {
        status: 200,
        body: {
          choices: [{ message: { content: "OK" } }],
          usage: { prompt_tokens: 5, completion_tokens: 5 },
        },
      },
    ]);
    restore = mock.restore;

    const result = await callModel("test-key", "openai/gpt-4o", [{ role: "user", content: "test" }]);
    assert.equal(result.response, "OK");
    assert.ok(mock.calls.length >= 2, `Expected >= 2 calls, got ${mock.calls.length}`);
  });

  it("retries on 500 server error", async () => {
    const mock = mockFetch([
      { status: 500, body: {} },
      {
        status: 200,
        body: {
          choices: [{ message: { content: "OK" } }],
          usage: {},
        },
      },
    ]);
    restore = mock.restore;

    const result = await callModel("test-key", "openai/gpt-4o", [{ role: "user", content: "test" }]);
    assert.equal(result.response, "OK");
    assert.ok(mock.calls.length >= 2);
  });

  it("returns error on 4xx client error without retry", async () => {
    const mock = mockFetch([{ status: 400, body: { error: "bad request" } }]);
    restore = mock.restore;

    const result = await callModel("test-key", "openai/gpt-4o", [{ role: "user", content: "test" }]);
    assert.equal(result.response, null);
    assert.ok(result.error.includes("400"));
    assert.equal(mock.calls.length, 1);
  });

  it("returns error after MAX_RETRIES exhausted", async () => {
    const mock = mockFetch([
      { status: 429, body: {}, headers: { "retry-after": "0" } },
      { status: 429, body: {}, headers: { "retry-after": "0" } },
      { status: 429, body: {}, headers: { "retry-after": "0" } },
    ]);
    restore = mock.restore;

    const result = await callModel("test-key", "openai/gpt-4o", [{ role: "user", content: "test" }]);
    assert.equal(result.response, null);
    assert.ok(result.error !== null);
    assert.equal(mock.calls.length, 3);
  });
});

describe("runTask()", () => {
  let restore;

  afterEach(() => {
    if (restore) restore();
  });

  it("builds correct message array with system_prompt and prompt", async () => {
    const mock = mockFetch([
      {
        status: 200,
        body: {
          choices: [{ message: { content: "Response" } }],
          usage: {},
        },
      },
    ]);
    restore = mock.restore;

    const task = { id: "test_001", prompt: "What DB?", system_prompt: "Be specific." };
    await runTask("test-key", task, "openai/gpt-4o");

    const body = JSON.parse(mock.calls[0].options.body);
    assert.equal(body.messages.length, 2);
    assert.equal(body.messages[0].role, "system");
    assert.equal(body.messages[0].content, "Be specific.");
    assert.equal(body.messages[1].role, "user");
    assert.equal(body.messages[1].content, "What DB?");
  });
});
