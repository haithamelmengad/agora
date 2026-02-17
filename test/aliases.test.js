const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { PRODUCT_ALIASES, ALIAS_TO_CANONICAL } = require("../lib/product-aliases");

describe("PRODUCT_ALIASES data integrity", () => {
  it("has at least 100 canonical products", () => {
    assert.ok(
      Object.keys(PRODUCT_ALIASES).length >= 100,
      `Expected >= 100 products, got ${Object.keys(PRODUCT_ALIASES).length}`
    );
  });

  it("every canonical product has at least one alias", () => {
    for (const [canonical, aliases] of Object.entries(PRODUCT_ALIASES)) {
      assert.ok(
        Array.isArray(aliases) && aliases.length >= 1,
        `Product "${canonical}" has no aliases`
      );
    }
  });

  it("all aliases are lowercase strings", () => {
    for (const [canonical, aliases] of Object.entries(PRODUCT_ALIASES)) {
      for (const alias of aliases) {
        assert.equal(typeof alias, "string", `Alias in "${canonical}" is not a string`);
        assert.equal(alias, alias.toLowerCase(), `Alias "${alias}" in "${canonical}" is not lowercase`);
      }
    }
  });

  it("no duplicate aliases across different products", () => {
    const seen = new Map();
    for (const [canonical, aliases] of Object.entries(PRODUCT_ALIASES)) {
      for (const alias of aliases) {
        const lower = alias.toLowerCase();
        if (seen.has(lower)) {
          assert.fail(
            `Duplicate alias "${alias}" found in "${canonical}" and "${seen.get(lower)}"`
          );
        }
        seen.set(lower, canonical);
      }
    }
  });
});

describe("ALIAS_TO_CANONICAL reverse lookup", () => {
  it("has an entry for every alias", () => {
    let totalAliases = 0;
    for (const aliases of Object.values(PRODUCT_ALIASES)) {
      totalAliases += aliases.length;
    }
    assert.equal(
      Object.keys(ALIAS_TO_CANONICAL).length,
      totalAliases,
      "ALIAS_TO_CANONICAL count does not match total aliases"
    );
  });

  it("maps each alias back to the correct canonical name", () => {
    assert.equal(ALIAS_TO_CANONICAL["stripe"], "stripe");
    assert.equal(ALIAS_TO_CANONICAL["supabase.com"], "supabase");
    assert.equal(ALIAS_TO_CANONICAL["next.js"], "nextjs");
    assert.equal(ALIAS_TO_CANONICAL["github actions"], "github_actions");
    assert.equal(ALIAS_TO_CANONICAL["aws cognito"], "cognito");
  });

  it("known critical products exist as canonical keys", () => {
    const critical = [
      "stripe", "supabase", "vercel", "react", "nextjs",
      "openai_api", "github_actions", "figma", "notion", "twilio",
    ];
    for (const product of critical) {
      assert.ok(
        PRODUCT_ALIASES[product],
        `Critical product "${product}" missing from PRODUCT_ALIASES`
      );
    }
  });

  it("canonical product IDs are valid snake_case identifiers", () => {
    const pattern = /^[a-z][a-z0-9_]*$/;
    for (const canonical of Object.keys(PRODUCT_ALIASES)) {
      assert.ok(
        pattern.test(canonical),
        `Product ID "${canonical}" is not valid snake_case`
      );
    }
  });
});
