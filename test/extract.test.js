const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { extractDictionary, mergeExtractions } = require("../lib/extract");

describe("extractDictionary", () => {
  it("extracts a single known product from text", () => {
    const results = extractDictionary("I recommend using Stripe for payments");
    assert.equal(results.length, 1);
    assert.equal(results[0].product, "stripe");
    assert.equal(results[0].source, "dictionary");
  });

  it("extracts multiple products in mention order", () => {
    const results = extractDictionary("Use Supabase for the database and Stripe for payments");
    assert.ok(results.length >= 2);
    const products = results.map((r) => r.product);
    assert.ok(products.indexOf("supabase") < products.indexOf("stripe"));
  });

  it("handles case-insensitive matching", () => {
    const r1 = extractDictionary("STRIPE is great");
    const r2 = extractDictionary("stripe is great");
    const r3 = extractDictionary("Stripe is great");
    assert.equal(r1[0].product, "stripe");
    assert.equal(r2[0].product, "stripe");
    assert.equal(r3[0].product, "stripe");
  });

  it("matches multi-word aliases", () => {
    const results = extractDictionary("I suggest using Lemon Squeezy for selling digital products");
    const products = results.map((r) => r.product);
    assert.ok(products.includes("lemonsqueezy"));
  });

  it("does not match partial words", () => {
    // "expressed" should not match "express"
    const results = extractDictionary("I expressed my opinion about the code");
    const products = results.map((r) => r.product);
    assert.ok(!products.includes("express"), "Should not match 'expressed' as 'express'");
  });

  it("deduplicates products - returns each canonical name once", () => {
    const results = extractDictionary("Stripe and stripe.com and stripe api are all great");
    const stripes = results.filter((r) => r.product === "stripe");
    assert.equal(stripes.length, 1);
  });

  it("prefers longest alias match", () => {
    const results = extractDictionary("Use Cloudflare Workers for edge computing");
    const products = results.map((r) => r.product);
    assert.ok(products.includes("cloudflare_workers"));
  });

  it("returns empty array for text with no known products", () => {
    const results = extractDictionary("I like pizza and dogs");
    assert.equal(results.length, 0);
  });

  it("handles empty string input", () => {
    const results = extractDictionary("");
    assert.equal(results.length, 0);
  });
});

describe("mergeExtractions", () => {
  it("merges dictionary-only results correctly", () => {
    const dict = [{ product: "stripe", position: 0, alias_matched: "stripe", source: "dictionary" }];
    const result = mergeExtractions(dict, null);
    assert.equal(result.length, 1);
    assert.equal(result[0].mention_type, "first_pick");
    assert.equal(result[0].product_id, "stripe");
  });

  it("marks first_pick from judge results", () => {
    const dict = [
      { product: "stripe", position: 0, alias_matched: "stripe", source: "dictionary" },
      { product: "paypal", position: 20, alias_matched: "paypal", source: "dictionary" },
    ];
    const judge = { products: ["Stripe", "PayPal"], first_pick: "Stripe", score: 8 };
    const result = mergeExtractions(dict, judge);
    const stripe = result.find((m) => m.product_id === "stripe");
    assert.equal(stripe.mention_type, "first_pick");
    assert.equal(stripe.source, "both");
  });

  it("adds judge-only products with lower confidence", () => {
    const dict = [{ product: "stripe", position: 0, alias_matched: "stripe", source: "dictionary" }];
    const judge = { products: ["Stripe", "PayPal"], first_pick: "Stripe", score: 8 };
    const result = mergeExtractions(dict, judge);
    const paypal = result.find((m) => m.product_id === "paypal");
    assert.ok(paypal, "PayPal should be added from judge");
    assert.equal(paypal.confidence, 0.8);
    assert.equal(paypal.source, "llm_judge");
  });

  it("ensures exactly one first_pick exists", () => {
    const dict = [
      { product: "stripe", position: 0, alias_matched: "stripe", source: "dictionary" },
      { product: "paypal", position: 20, alias_matched: "paypal", source: "dictionary" },
    ];
    const result = mergeExtractions(dict, null);
    const fps = result.filter((m) => m.mention_type === "first_pick");
    assert.equal(fps.length, 1);
  });

  it("handles empty inputs gracefully", () => {
    const result = mergeExtractions([], null);
    assert.equal(result.length, 0);
  });
});
