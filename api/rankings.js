/**
 * GET /api/rankings — Live rankings endpoint
 *
 * Returns the latest computed rankings from Supabase.
 * Falls back to the static rankings.json if Supabase is unavailable.
 * CDN-cached for 1 hour, stale-while-revalidate for 24 hours.
 */

const { getLatestRankings } = require("../lib/compute-rankings");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  // CDN cache: 1 hour fresh, serve stale up to 24 hours while revalidating
  res.setHeader("Cache-Control", "s-maxage=3600, stale-while-revalidate=86400");
  res.setHeader("Access-Control-Allow-Origin", "*");

  try {
    const rankings = await getLatestRankings();

    if (rankings && rankings.products && rankings.products.length > 0) {
      return res.status(200).json(rankings);
    }

    // No cached rankings yet — return empty signal so frontend uses hardcoded data
    return res.status(200).json({ products: [], meta: { fallback: true } });
  } catch (err) {
    console.error("Rankings endpoint error:", err.message);
    // Return empty so frontend falls back gracefully
    return res.status(200).json({ products: [], meta: { fallback: true, error: err.message } });
  }
};
