const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const crypto = require("crypto");
const path = require("path");

/**
 * Pure functions copied from index.html (lines 518-546).
 * These are tested here because index.html has no module system.
 * The drift detection test below catches if these diverge from the source.
 */
const f = "f", m = "m";

function score(p) {
  let t = 0, n = 0;
  const ms = { C: 0, G: 0, Ge: 0, Gr: 0 };
  for (const [, mo] of Object.entries(p[4])) {
    n++;
    for (const [k, v] of Object.entries(mo)) {
      if (v === f) { t += 10; ms[k] += 10; }
      else if (v === m) { t += 4; ms[k] += 4; }
    }
  }
  return { raw: t, n, ms };
}

function slug(n) {
  return n.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-$/, "");
}

function il(h) {
  if (!h || h === "#000" || h === "#111" || h === "#000000") return false;
  const c = h.replace("#", "");
  if (c.length < 6) return false;
  const r = parseInt(c.substr(0, 2), 16),
    g = parseInt(c.substr(2, 2), 16),
    b = parseInt(c.substr(4, 2), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 180;
}

function mc(k) { return k === "C" ? "c" : k === "G" ? "g" : k === "Ge" ? "ge" : k === "Gr" ? "gr" : ""; }
function mn(k) { return k === "C" ? "Claude" : k === "G" ? "GPT-4" : k === "Ge" ? "Gemini" : k === "Gr" ? "Grok" : ""; }

// --- Tests ---

describe("score()", () => {
  it("scores all first_picks as 10 points each", () => {
    const p = ["Stripe", "payments", "#635bff", "S", { pay: { C: f, G: f, Ge: f, Gr: f } }, "desc"];
    const s = score(p);
    assert.equal(s.raw, 40);
    assert.equal(s.n, 1);
    assert.deepEqual(s.ms, { C: 10, G: 10, Ge: 10, Gr: 10 });
  });

  it("scores mentioned as 4 points", () => {
    const p = ["Test", "cat", "#fff", "T", { pay: { C: m, G: m, Ge: m, Gr: m } }, "desc"];
    const s = score(p);
    assert.equal(s.raw, 16);
    assert.deepEqual(s.ms, { C: 4, G: 4, Ge: 4, Gr: 4 });
  });

  it("handles mixed first_pick and mentioned", () => {
    const p = ["Test", "cat", "#fff", "T", { pay: { C: f, G: m, Ge: null, Gr: m } }, "desc"];
    const s = score(p);
    assert.equal(s.raw, 18);
    assert.deepEqual(s.ms, { C: 10, G: 4, Ge: 0, Gr: 4 });
  });

  it("handles null values", () => {
    const p = ["Test", "cat", "#fff", "T", { pay: { C: f, G: null, Ge: null, Gr: null } }, "desc"];
    const s = score(p);
    assert.equal(s.raw, 10);
    assert.deepEqual(s.ms, { C: 10, G: 0, Ge: 0, Gr: 0 });
  });

  it("handles multiple prompt groups", () => {
    const p = ["Test", "cat", "#fff", "T", { pay: { C: f, G: f }, db: { C: m, G: m } }, "desc"];
    const s = score(p);
    assert.equal(s.raw, 28);
    assert.equal(s.n, 2);
  });
});

describe("slug()", () => {
  it("lowercases and hyphenates product names", () => {
    assert.equal(slug("Next.js"), "next-js");
    assert.equal(slug("AWS S3"), "aws-s3");
  });

  it("strips trailing hyphens", () => {
    assert.equal(slug("React."), "react");
  });

  it("handles already-slugified names", () => {
    assert.equal(slug("stripe"), "stripe");
  });
});

describe("il() - isLight color check", () => {
  it("identifies dark colors correctly", () => {
    assert.equal(il("#000000"), false);
    assert.equal(il("#111"), false);
    assert.equal(il("#000"), false);
    assert.equal(il("#1a1a1a"), false);
  });

  it("identifies light colors correctly", () => {
    assert.equal(il("#ffffff"), true);
    assert.equal(il("#f0f0f0"), true);
    assert.equal(il("#ffca28"), true);
  });
});

describe("mc() and mn() - model key/name mapping", () => {
  it("maps model keys to CSS classes", () => {
    assert.equal(mc("C"), "c");
    assert.equal(mc("G"), "g");
    assert.equal(mc("Ge"), "ge");
    assert.equal(mc("Gr"), "gr");
  });

  it("maps model keys to display names", () => {
    assert.equal(mn("C"), "Claude");
    assert.equal(mn("G"), "GPT-4");
    assert.equal(mn("Ge"), "Gemini");
    assert.equal(mn("Gr"), "Grok");
  });
});

describe("frontend function sync check", () => {
  it("detects if source functions in index.html have changed", () => {
    const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
    // Extract the function block: score(), slug(), il(), mc(), mn()
    const start = html.indexOf("function score(p){");
    const end = html.indexOf("let activeTab=");
    assert.ok(start > 0, "Could not find score() in index.html");
    assert.ok(end > start, "Could not find activeTab boundary in index.html");
    const block = html.slice(start, end).trim();
    const hash = crypto.createHash("sha256").update(block).digest("hex").slice(0, 16);
    // Update this hash when you intentionally modify frontend functions
    const EXPECTED_HASH = "079e0dbde60df4df";
    assert.equal(
      hash,
      EXPECTED_HASH,
      `Frontend functions changed (hash: ${hash}). Update test/frontend.test.js to match.`
    );
  });
});
