# Agora

**The AI Product Index** — a live leaderboard tracking which SaaS products AI models actually recommend.

Four LLMs are benchmarked weekly on 48 real-world developer tasks (choosing a payment processor, picking a database, selecting a CI/CD tool, etc.). Every product recommendation is tracked, scored, and ranked.

**[aiproductindex.com](https://aiproductindex.com)**

## How Scoring Works

Each week, 4 models answer 48 tasks. For each response:

| Mention Type | Points | Meaning |
|-------------|--------|---------|
| **First Pick** | 10 | The model's top recommendation |
| **Mentioned** | 4 | Named but not the primary choice |

Scores aggregate across all models and tasks. A product scoring 160/192 means it was the first pick on nearly every task where it's relevant, by every model.

## Models

| Key | Model | Provider |
|-----|-------|----------|
| C | Claude Sonnet 4.5 | Anthropic |
| G | GPT-4o | OpenAI |
| Ge | Gemini 2.5 Flash | Google |
| Gr | Grok 3 | xAI |

## Architecture

```
┌─────────────┐    ┌──────────────┐    ┌───────────┐
│  index.html │◄───│ /api/rankings│◄───│ Supabase  │
│  (SPA)      │    │ (Vercel Fn)  │    │ (Postgres)│
└─────────────┘    └──────────────┘    └───────────┘
                                             ▲
                   ┌──────────────┐          │
                   │  /api/cron   │──────────┘
                   │ (weekly run) │───► OpenRouter (4 LLMs)
                   └──────────────┘
```

- **Frontend**: Single-file vanilla JS SPA, no build step. Fetches live rankings from `/api/rankings`, falls back to hardcoded data if the API is down.
- **Rankings API**: Serves cached rankings from Supabase with 1-hour CDN cache. Always returns 200.
- **Cron**: Runs every Sunday at 3am UTC. Sends 48 tasks to 4 models via OpenRouter, extracts product mentions, computes scores, and caches results.

## Quick Start

```bash
# Install dependencies
npm install

# Run tests
npm test

# Deploy to Vercel
vercel
```

### Environment Variables

```bash
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...
OPENROUTER_API_KEY=sk-or-...
CRON_SECRET=your-secret-token
```

### Database Setup

1. Create a Supabase project
2. Run `seed/migrate.sql` in the SQL editor
3. Run `node seed/seed-supabase.js` to populate initial data

## Testing

```bash
npm test                  # All 61 tests
npm run test:unit         # Unit tests only (aliases, tasks, extraction, frontend)
npm run test:integration  # Integration tests (API, rankings, OpenRouter)
```

Zero test dependencies — uses Node.js built-in `node:test` and `node:assert`.

## Project Structure

```
index.html              Single-page app (frontend)
api/
  rankings.js           GET endpoint — cached rankings
  cron.js               Weekly benchmark runner
lib/
  product-aliases.js    154 products, 272 alias lookups
  tasks.js              48 benchmark tasks (6 categories)
  openrouter.js         LLM API caller with retry logic
  extract.js            Product mention extraction
  compute-rankings.js   Score aggregation
  supabase.js           Database client
seed/
  migrate.sql           Database schema
  seed-supabase.js      Initial data seeder
test/
  helpers.js            Mock factories
  *.test.js             61 tests across 7 files
observatory/            Legacy Python evaluation system
```

## License

MIT
