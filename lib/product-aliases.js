/**
 * Product alias dictionary — maps canonical product IDs to arrays of lowercase aliases.
 * Ported from observatory/extract.py PRODUCT_ALIASES.
 */
const PRODUCT_ALIASES = {
  // Payments
  stripe: ["stripe", "stripe.com", "stripe api", "stripe sdk", "stripe checkout", "stripe billing"],
  square: ["square", "square api", "square payments"],
  paypal: ["paypal", "paypal api", "braintree"],
  lemonsqueezy: ["lemon squeezy", "lemonsqueezy"],
  paddle: ["paddle", "paddle.com"],
  chargebee: ["chargebee"],
  recurly: ["recurly"],
  adyen: ["adyen"],
  wise: ["wise", "wise api", "transferwise"],
  plaid: ["plaid", "plaid api"],
  razorpay: ["razorpay"],

  // Database
  supabase: ["supabase", "supabase.com", "supabase-js"],
  postgresql: ["postgresql", "postgres", "psql"],
  firebase: ["firebase", "firestore", "firebase realtime"],
  mongodb: ["mongodb", "mongo", "mongoose"],
  planetscale: ["planetscale"],
  neon: ["neon", "neon.tech", "neon postgres"],
  turso: ["turso", "libsql"],
  cockroachdb: ["cockroachdb", "cockroach"],
  upstash: ["upstash", "upstash redis"],
  redis: ["redis", "redis cloud"],
  dynamodb: ["dynamodb", "dynamo"],
  prisma: ["prisma", "prisma orm"],
  drizzle: ["drizzle", "drizzle orm"],

  // Auth
  clerk: ["clerk", "clerk.com", "clerk auth"],
  auth0: ["auth0"],
  nextauth: ["nextauth", "next-auth", "authjs", "auth.js"],
  firebase_auth: ["firebase auth", "firebase authentication"],
  supabase_auth: ["supabase auth"],
  keycloak: ["keycloak"],
  okta: ["okta"],
  cognito: ["cognito", "aws cognito"],
  stytch: ["stytch"],
  workos: ["workos"],
  lucia: ["lucia", "lucia auth"],

  // Hosting
  vercel: ["vercel", "vercel.com"],
  netlify: ["netlify", "netlify.com"],
  aws: ["aws", "amazon web services"],
  cloudflare_pages: ["cloudflare pages", "cf pages"],
  cloudflare_workers: ["cloudflare workers", "cf workers"],
  railway: ["railway", "railway.app"],
  render: ["render", "render.com"],
  fly: ["fly.io", "fly"],
  digitalocean: ["digitalocean", "digital ocean"],
  heroku: ["heroku"],
  gcp: ["google cloud", "gcp", "cloud run"],

  // Email
  resend: ["resend", "resend.com"],
  sendgrid: ["sendgrid", "twilio sendgrid"],
  postmark: ["postmark"],
  mailgun: ["mailgun"],
  ses: ["amazon ses", "aws ses"],
  mailchimp: ["mailchimp", "mailchimp transactional", "mandrill"],
  brevo: ["brevo", "sendinblue"],
  loops: ["loops.so", "loops"],
  convertkit: ["convertkit", "kit.com"],
  buttondown: ["buttondown"],

  // Search
  algolia: ["algolia"],
  elasticsearch: ["elasticsearch", "elastic"],
  meilisearch: ["meilisearch"],
  typesense: ["typesense"],
  pinecone: ["pinecone"],
  weaviate: ["weaviate"],
  qdrant: ["qdrant"],
  chromadb: ["chromadb", "chroma"],

  // Analytics
  posthog: ["posthog"],
  mixpanel: ["mixpanel"],
  amplitude: ["amplitude"],
  plausible: ["plausible"],
  google_analytics: ["google analytics", "ga4"],
  segment: ["segment", "twilio segment"],
  heap: ["heap", "heap analytics"],
  datadog: ["datadog"],

  // AI/ML
  openai_api: ["openai api", "openai", "gpt api", "chatgpt api"],
  anthropic_api: ["anthropic api", "claude api", "anthropic"],
  huggingface: ["hugging face", "huggingface", "hf"],
  replicate: ["replicate"],
  together: ["together ai", "together.ai"],
  langchain: ["langchain"],
  llamaindex: ["llamaindex", "llama index"],
  vercel_ai: ["vercel ai sdk", "ai sdk"],
  cohere: ["cohere"],

  // DevOps
  github_actions: ["github actions"],
  docker: ["docker", "dockerfile"],
  terraform: ["terraform"],
  kubernetes: ["kubernetes", "k8s"],
  sentry: ["sentry"],
  grafana: ["grafana"],
  prometheus: ["prometheus"],
  pulumi: ["pulumi"],

  // Frameworks
  nextjs: ["next.js", "nextjs", "next js"],
  react: ["react", "reactjs", "react.js"],
  vue: ["vue", "vue.js", "vuejs"],
  svelte: ["svelte", "sveltekit"],
  nuxt: ["nuxt", "nuxt.js"],
  remix: ["remix", "remix.run"],
  astro: ["astro", "astro.build"],
  angular: ["angular"],
  django: ["django"],
  fastapi: ["fastapi", "fast api"],
  express: ["express", "express.js", "expressjs"],
  rails: ["rails", "ruby on rails"],
  laravel: ["laravel"],
  flask: ["flask"],
  tailwind: ["tailwind", "tailwindcss", "tailwind css"],
  shadcn: ["shadcn", "shadcn/ui", "shadcn ui"],

  // Design
  figma: ["figma"],
  framer: ["framer"],
  canva: ["canva"],
  adobe_xd: ["adobe xd"],
  sketch: ["sketch"],
  excalidraw: ["excalidraw"],

  // Productivity
  notion: ["notion"],
  linear: ["linear", "linear.app"],
  obsidian: ["obsidian"],
  todoist: ["todoist"],
  asana: ["asana"],
  jira: ["jira"],
  monday: ["monday.com", "monday"],
  clickup: ["clickup"],
  coda: ["coda"],

  // CRM
  hubspot: ["hubspot"],
  salesforce: ["salesforce"],
  pipedrive: ["pipedrive"],
  attio: ["attio"],
  folk: ["folk crm", "folk.app"],
  close: ["close.com", "close crm"],
  zoho_crm: ["zoho crm", "zoho"],
  freshsales: ["freshsales"],

  // Communication
  twilio: ["twilio", "twilio api"],
  slack_api: ["slack api", "slack sdk"],
  discord_api: ["discord api", "discord.js", "discord bot"],
  sendbird: ["sendbird"],
  stream: ["stream", "getstream"],
  vonage: ["vonage", "nexmo"],
  telegram_api: ["telegram api", "telegram bot"],

  // Storage / CDN
  s3: ["aws s3", "amazon s3", "s3 bucket"],
  cloudflare_r2: ["cloudflare r2", "r2 storage"],
  gcs: ["google cloud storage", "gcs"],
  azure_blob: ["azure blob", "blob storage"],
  backblaze: ["backblaze", "b2"],
  bunny: ["bunny cdn", "bunny.net"],
  cloudinary: ["cloudinary"],
  uploadthing: ["uploadthing"],
  imgix: ["imgix"],

  // CMS
  wordpress: ["wordpress"],
  sanity: ["sanity", "sanity.io"],
  strapi: ["strapi"],
  contentful: ["contentful"],
  payload: ["payload cms", "payload"],
  ghost: ["ghost", "ghost cms"],
  directus: ["directus"],
  keystonejs: ["keystone", "keystonejs"],
  hygraph: ["hygraph", "graphcms"],
  builder_io: ["builder.io", "builder io"],
};

// Build reverse lookup: alias → canonical name
const ALIAS_TO_CANONICAL = {};
for (const [canonical, aliases] of Object.entries(PRODUCT_ALIASES)) {
  for (const alias of aliases) {
    ALIAS_TO_CANONICAL[alias.toLowerCase()] = canonical;
  }
}

module.exports = { PRODUCT_ALIASES, ALIAS_TO_CANONICAL };
