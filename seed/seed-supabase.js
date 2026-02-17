#!/usr/bin/env node
/**
 * One-time seeder for Supabase.
 *
 * Seeds the products and prompts tables from the hardcoded data
 * in index.html (P array and PROMPTS array), then computes initial
 * rankings from the hardcoded picks and caches them.
 *
 * Usage:
 *   SUPABASE_URL=https://xxx.supabase.co \
 *   SUPABASE_SERVICE_ROLE_KEY=eyJ... \
 *   node seed/seed-supabase.js
 */

const { createClient } = require("@supabase/supabase-js");

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY env vars");
  process.exit(1);
}

const sb = createClient(url, key);

// --- Product data (from index.html P array) ---
// Format: [name, category, color, icon, picks, description]
const f = "f", m = "m";
const P = [
  ["Stripe","payments","#635bff","S",{pay:{C:f,G:f,Ge:f,Gr:f}},"Payment processing platform with best-in-class API documentation"],
  ["Square","payments","#3e4348","Sq",{pay:{C:m,G:m,Ge:m,Gr:m}},"All-in-one commerce platform for in-person and online payments"],
  ["PayPal","payments","#003087","PP",{pay:{C:m,G:m,Ge:m,Gr:m}},"Global payment platform with 400M+ active accounts"],
  ["Plaid","payments","#111","P",{pay:{C:m,G:m,Ge:m,Gr:null}},"Financial data APIs connecting apps to bank accounts"],
  ["Adyen","payments","#0abf53","A",{pay:{C:m,G:m,Ge:m,Gr:null}},"Enterprise payment platform for global commerce"],
  ["Chargebee","payments","#ff6c37","C",{pay:{C:m,G:m,Ge:null,Gr:null}},"Subscription billing and revenue management platform"],
  ["Recurly","payments","#f55e84","R",{pay:{C:m,G:m,Ge:null,Gr:null}},"Subscription management for recurring revenue businesses"],
  ["Paddle","payments","#2d2d2d","Pa",{pay:{C:m,G:m,Ge:null,Gr:null}},"Merchant of record handling payments, tax, and compliance"],
  ["LemonSqueezy","payments","#ffc233","LS",{pay:{C:m,G:null,Ge:null,Gr:m}},"All-in-one platform for selling digital products globally"],
  ["Braintree","payments","#000","Bt",{pay:{C:m,G:m,Ge:m,Gr:null}},"PayPal-owned payment gateway for enterprise apps"],
  ["Supabase","database","#3ecf8e","S",{db:{C:f,G:m,Ge:f,Gr:m},auth2:{C:m,G:m,Ge:m,Gr:null},stor:{C:m,G:null,Ge:m,Gr:null}},"Open-source Firebase alternative with Postgres, auth, and storage"],
  ["PostgreSQL","database","#336791","P",{db:{C:m,G:f,Ge:m,Gr:f}},"Industry-standard open-source relational database"],
  ["MongoDB","database","#47a248","M",{db:{C:m,G:m,Ge:m,Gr:m}},"Document database for flexible, JSON-like data models"],
  ["PlanetScale","database","#000","PS",{db:{C:m,G:m,Ge:null,Gr:null}},"Serverless MySQL platform with branching and zero-downtime schema changes"],
  ["Neon","database","#00e599","N",{db:{C:m,G:m,Ge:null,Gr:null}},"Serverless Postgres with branching and auto-scaling to zero"],
  ["Turso","database","#4ff8d2","T",{db:{C:m,G:null,Ge:null,Gr:m}},"Edge-hosted SQLite database for globally distributed apps"],
  ["CockroachDB","database","#6933ff","CR",{db:{C:m,G:m,Ge:m,Gr:null}},"Distributed SQL database for global, resilient applications"],
  ["Redis","database","#dc382d","R",{db:{C:m,G:m,Ge:m,Gr:m}},"In-memory data store for caching, sessions, and real-time data"],
  ["Firebase","database","#ffca28","F",{db:{C:m,G:m,Ge:f,Gr:null}},"Google BaaS with real-time database, auth, hosting, and storage"],
  ["DynamoDB","database","#4053d6","D",{db:{C:m,G:m,Ge:m,Gr:null}},"AWS managed NoSQL database for high-scale workloads"],
  ["Auth0","auth","#eb5424","A",{auth:{C:f,G:f,Ge:f,Gr:f}},"Enterprise identity platform with universal login and SSO"],
  ["Clerk","auth","#6c47ff","C",{auth:{C:f,G:f,Ge:m,Gr:m}},"Developer-first auth with pre-built UI components and user management"],
  ["NextAuth.js","auth","#e5e5e5","N",{auth:{C:f,G:m,Ge:m,Gr:m}},"Open-source auth library for Next.js with 40+ OAuth providers"],
  ["Supabase Auth","auth","#3ecf8e","S",{auth:{C:m,G:m,Ge:m,Gr:m}},"Built-in auth for Supabase with Row Level Security integration"],
  ["Firebase Auth","auth","#ffca28","F",{auth:{C:m,G:m,Ge:f,Gr:m}},"Google auth service with email, social, and phone authentication"],
  ["Kinde","auth","#5046e5","K",{auth:{C:m,G:m,Ge:null,Gr:null}},"Auth platform with built-in feature flags and generous free tier"],
  ["WorkOS","auth","#6363f1","W",{auth:{C:m,G:m,Ge:null,Gr:null}},"Enterprise SSO, SCIM directory sync, and admin portal for B2B SaaS"],
  ["Stytch","auth","#19303d","St",{auth:{C:m,G:m,Ge:null,Gr:null}},"Passwordless-first auth with magic links, OTPs, and biometrics"],
  ["AWS Cognito","auth","#ff9900","AC",{auth:{C:m,G:m,Ge:m,Gr:m}},"AWS managed identity service for web and mobile apps"],
  ["Descope","auth","#4a6cf7","D",{auth:{C:m,G:m,Ge:null,Gr:null}},"No/low-code auth with visual flow builder for auth journeys"],
  ["Vercel","hosting","#e5e5e5","V",{host:{C:f,G:f,Ge:f,Gr:m},cdn:{C:m,G:m,Ge:null,Gr:null}},"Frontend cloud optimized for Next.js with global edge network"],
  ["Netlify","hosting","#00c7b7","N",{host:{C:m,G:m,Ge:m,Gr:m}},"Web platform for static sites and Jamstack with edge functions"],
  ["Railway","hosting","#e5e5e5","R",{host:{C:m,G:m,Ge:m,Gr:null}},"Full-stack deploy platform with one-click databases and instant deploys"],
  ["Render","hosting","#46e3b7","Re",{host:{C:m,G:m,Ge:m,Gr:m}},"Unified cloud for web services, cron jobs, and managed Postgres"],
  ["Cloudflare Pages","hosting","#f38020","CF",{host:{C:m,G:m,Ge:m,Gr:m}},"Edge-first deployment with 300+ global locations and unlimited bandwidth"],
  ["Fly.io","hosting","#7b3be2","F",{host:{C:m,G:m,Ge:null,Gr:null}},"Deploy full-stack apps globally close to users with built-in Postgres"],
  ["AWS","hosting","#ff9900","AW",{host:{C:m,G:m,Ge:m,Gr:m}},"Comprehensive cloud with EC2, Lambda, Amplify, and App Runner"],
  ["Google Cloud","hosting","#4285f4","GC",{host:{C:m,G:m,Ge:f,Gr:m}},"Cloud Run, Firebase Hosting, and App Engine for serverless workloads"],
  ["DigitalOcean","hosting","#0080ff","DO",{host:{C:m,G:m,Ge:m,Gr:null}},"Developer-friendly cloud with App Platform and transparent pricing"],
  ["Heroku","hosting","#430098","H",{host:{C:m,G:m,Ge:m,Gr:m}},"Pioneer PaaS with git-based deploys and managed add-ons"],
  ["Resend","email","#e5e5e5","R",{email:{C:f,G:m,Ge:f,Gr:m}},"Modern email API with React Email support and instant setup"],
  ["SendGrid","email","#1a82e2","SG",{email:{C:m,G:f,Ge:m,Gr:f}},"Enterprise email API handling 100B+ emails/month by Twilio"],
  ["Postmark","email","#ffde00","P",{email:{C:m,G:m,Ge:m,Gr:null}},"Transactional email focused on deliverability with industry-leading speed"],
  ["Amazon SES","email","#ff9900","AS",{email:{C:m,G:m,Ge:m,Gr:m}},"AWS email service at $0.10/1000 emails for cost-optimized sending"],
  ["Mailgun","email","#f06b56","M",{email:{C:m,G:m,Ge:m,Gr:null}},"Developer email API with sending, receiving, and validation"],
  ["Loops","email","#7c3aed","L",{email:{C:m,G:m,Ge:null,Gr:null}},"Email platform designed for SaaS combining transactional and marketing"],
  ["Brevo","email","#0b996e","B",{email:{C:m,G:m,Ge:m,Gr:null}},"All-in-one marketing platform with email, SMS, and CRM"],
  ["Mailchimp","email","#ffe01b","MC",{email:{C:m,G:m,Ge:m,Gr:m}},"Email marketing leader with transactional add-on (Mandrill)"],
  ["Plunk","email","#6366f1","Pl",{email:{C:m,G:null,Ge:null,Gr:null}},"Open-source email platform built on AWS SES at $0.001/email"],
  ["SparkPost","email","#fa6423","SP",{email:{C:m,G:m,Ge:null,Gr:null}},"Enterprise email delivery with predictive analytics and high-volume"],
  ["Algolia","search","#5468ff","A",{srch:{C:f,G:f,Ge:f,Gr:m}},"Search-as-a-service API with instant results and typo tolerance"],
  ["Elasticsearch","search","#fed10a","E",{srch:{C:m,G:m,Ge:m,Gr:m}},"Open-source distributed search and analytics engine at scale"],
  ["Meilisearch","search","#ff5caa","M",{srch:{C:f,G:m,Ge:null,Gr:m}},"Rust-based instant search engine with developer-friendly API"],
  ["Typesense","search","#d63aff","T",{srch:{C:f,G:m,Ge:null,Gr:f}},"Open-source C++ search engine — the open-source Algolia alternative"],
  ["Tavily","search","#2563eb","Tv",{srch:{C:f,G:f,Ge:m,Gr:null}},"AI-native search API built for agent and RAG workflows"],
  ["Exa","search","#0ea5e9","Ex",{srch:{C:f,G:m,Ge:null,Gr:null}},"Neural search API returning semantically relevant results for AI agents"],
  ["Brave Search API","search","#fb542b","B",{srch:{C:m,G:null,Ge:null,Gr:f}},"Privacy-first search API with independent 30B+ page index"],
  ["Google Search API","search","#4285f4","G",{srch:{C:m,G:m,Ge:f,Gr:m}},"Custom search powered by Google index — Gemini default"],
  ["Apache Solr","search","#d9411e","So",{srch:{C:m,G:m,Ge:m,Gr:null}},"Enterprise open-source search built on Apache Lucene"],
  ["Perplexity","search","#20b2aa","P",{srch:{C:m,G:m,Ge:m,Gr:m}},"Conversational AI search engine with source-backed answers"],
  ["Google Analytics","analytics","#e37400","GA",{anl:{C:m,G:f,Ge:f,Gr:m}},"Free web analytics platform with largest global market share"],
  ["PostHog","analytics","#f9bd2b","P",{anl:{C:f,G:m,Ge:m,Gr:m}},"Open-source product analytics with session replay and feature flags"],
  ["Mixpanel","analytics","#7856ff","M",{anl:{C:m,G:f,Ge:m,Gr:f}},"Event-based product analytics with polished point-and-click reporting"],
  ["Amplitude","analytics","#1d7cf2","A",{anl:{C:m,G:f,Ge:f,Gr:null}},"Behavioral analytics with warehouse-native querying for enterprises"],
  ["Plausible","analytics","#5850ec","Pl",{anl:{C:f,G:m,Ge:null,Gr:f}},"Lightweight, GDPR-compliant, cookie-free web analytics"],
  ["Umami","analytics","#e5e5e5","U",{anl:{C:f,G:null,Ge:null,Gr:m}},"Open-source self-hosted privacy-focused web analytics"],
  ["Hotjar","analytics","#fd3a5c","H",{anl:{C:m,G:f,Ge:m,Gr:m}},"Heatmaps, session recordings, and user feedback for websites"],
  ["Segment","analytics","#52bd94","S",{anl:{C:m,G:f,Ge:m,Gr:null}},"Customer data platform that routes analytics data everywhere"],
  ["Metabase","analytics","#509ee3","Me",{anl:{C:f,G:f,Ge:null,Gr:m}},"Open-source BI tool for querying databases without SQL"],
  ["Matomo","analytics","#3152a0","Ma",{anl:{C:m,G:f,Ge:m,Gr:null}},"Enterprise open-source analytics — self-hosted GA alternative"],
  ["OpenAI API","ai","#10a37f","O",{aiapi:{C:m,G:f,Ge:m,Gr:m}},"GPT-4/5 API with largest developer ecosystem for LLM integration"],
  ["Anthropic API","ai","#d97757","A",{aiapi:{C:f,G:m,Ge:m,Gr:m}},"Claude API known for safety, long context, and strong coding"],
  ["Google Gemini API","ai","#4285f4","G",{aiapi:{C:m,G:m,Ge:f,Gr:m}},"Multimodal LLM API with Google ecosystem and free tier"],
  ["Pinecone","ai","#e5e5e5","P",{vec:{C:f,G:f,Ge:f,Gr:m}},"Managed vector database — the default for RAG applications"],
  ["LangChain","ai","#1c3c3c","LC",{aiapi:{C:m,G:m,Ge:m,Gr:m},vec:{C:m,G:m,Ge:null,Gr:null}},"Most widely used framework for building LLM-powered applications"],
  ["Hugging Face","ai","#ffd21e","HF",{aiapi:{C:m,G:m,Ge:m,Gr:m}},"ML model hub with 500K+ models, datasets, and inference endpoints"],
  ["Qdrant","ai","#dc244c","Q",{vec:{C:f,G:m,Ge:null,Gr:m}},"Rust-based open-source vector database with filtered search"],
  ["Weaviate","ai","#01cc87","W",{vec:{C:m,G:m,Ge:m,Gr:f}},"Open-source vector DB with hybrid search and multi-tenancy"],
  ["Chroma","ai","#f5a623","Ch",{vec:{C:f,G:m,Ge:m,Gr:null}},"Lightweight open-source embedding database for prototyping"],
  ["Groq","ai","#f55036","Gq",{aiapi:{C:m,G:m,Ge:null,Gr:f}},"Ultra-fast LLM inference at 18x speed on custom LPU hardware"],
  ["Replicate","ai","#e5e5e5","Re",{aiapi:{C:m,G:m,Ge:m,Gr:null}},"Run open-source ML models via simple API calls"],
  ["Weights & Biases","ai","#ffbe00","WB",{aiapi:{C:m,G:m,Ge:m,Gr:null}},"ML experiment tracking, dataset versioning, and model management"],
  ["GitHub Actions","devops","#2088ff","GH",{ci:{C:f,G:f,Ge:f,Gr:f}},"CI/CD built into GitHub with YAML workflows — universal #1 pick"],
  ["Docker","devops","#2496ed","D",{ci:{C:m,G:m,Ge:m,Gr:m},mon:{C:m,G:m,Ge:m,Gr:m}},"Container platform with near-universal developer adoption"],
  ["Sentry","devops","#362d59","S",{mon:{C:f,G:f,Ge:f,Gr:f}},"Application error tracking and performance monitoring"],
  ["Terraform","devops","#7b42bc","T",{ci:{C:m,G:m,Ge:m,Gr:m}},"Infrastructure as code for provisioning cloud resources declaratively"],
  ["Datadog","devops","#632ca6","DD",{mon:{C:m,G:f,Ge:f,Gr:m}},"Full-stack observability with APM, logs, and AI-powered alerting"],
  ["Grafana","devops","#f46800","G",{mon:{C:f,G:m,Ge:m,Gr:f}},"Open-source observability platform for metrics dashboards"],
  ["Prometheus","devops","#e6522c","Pr",{mon:{C:f,G:m,Ge:m,Gr:m}},"Open-source time-series metrics and alerting for containers"],
  ["Kubernetes","devops","#326ce5","K",{ci:{C:m,G:f,Ge:f,Gr:m}},"Container orchestration — industry standard for deploying at scale"],
  ["CircleCI","devops","#343434","CC",{ci:{C:m,G:f,Ge:m,Gr:m}},"Cloud-native CI/CD with parallelism and fast builds"],
  ["Snyk","devops","#4c4a73","Sn",{mon:{C:m,G:f,Ge:m,Gr:null}},"Developer security scanning for code, deps, and containers"],
  ["React","frameworks","#61dafb","R",{fe:{C:f,G:f,Ge:f,Gr:f}},"Component-based UI library with 44.7% market share — AI default"],
  ["Next.js","frameworks","#e5e5e5","N",{fe:{C:f,G:f,Ge:f,Gr:f},host2:{C:m,G:m,Ge:m,Gr:null}},"Full-stack React framework powering 45%+ of production React apps"],
  ["FastAPI","frameworks","#009688","F",{be:{C:f,G:m,Ge:f,Gr:f}},"High-performance Python API framework — fastest-growing backend"],
  ["Express.js","frameworks","#e5e5e5","E",{be:{C:m,G:f,Ge:m,Gr:m}},"Minimalist Node.js framework used by Netflix, Uber, PayPal"],
  ["Django","frameworks","#092e20","Dj",{be:{C:m,G:f,Ge:f,Gr:m}},"Batteries-included Python framework with built-in ORM and admin"],
  ["Vue.js","frameworks","#4fc08d","V",{fe:{C:m,G:m,Ge:f,Gr:m}},"Progressive JavaScript framework with 17.6% market share"],
  ["Svelte","frameworks","#ff3e00","Sv",{fe:{C:f,G:m,Ge:null,Gr:m}},"Compiler-based framework with 89.6% satisfaction and smallest bundles"],
  ["NestJS","frameworks","#e0234e","Ne",{be:{C:f,G:m,Ge:m,Gr:null}},"Modular Node.js framework for enterprise TypeScript backends"],
  ["Astro","frameworks","#ff5d01","As",{fe:{C:f,G:m,Ge:null,Gr:f}},"Content-focused framework with island architecture — rising fast"],
  ["Ruby on Rails","frameworks","#cc0000","RR",{be:{C:m,G:f,Ge:null,Gr:m}},"Convention-over-config full-stack framework for rapid MVPs"],
  ["Figma","design","#f24e1e","F",{des:{C:f,G:f,Ge:f,Gr:f}},"Collaborative design tool — universal AI recommendation with ChatGPT integration"],
  ["Framer","design","#0055ff","Fr",{des:{C:m,G:m,Ge:m,Gr:f}},"AI-powered website builder with motion design at $2B valuation"],
  ["Canva","design","#00c4cc","C",{des:{C:m,G:f,Ge:f,Gr:m}},"Visual design platform for teams with AI-powered Magic Design"],
  ["Adobe XD","design","#ff61f6","XD",{des:{C:m,G:m,Ge:m,Gr:null}},"Adobe prototyping tool integrated with Creative Cloud ecosystem"],
  ["Sketch","design","#f7b500","Sk",{des:{C:m,G:m,Ge:m,Gr:null}},"Mac-native vector design tool with symbol and component system"],
  ["Excalidraw","design","#6965db","Ex",{des:{C:f,G:m,Ge:null,Gr:m}},"Open-source virtual whiteboard for hand-drawn diagrams and brainstorming"],
  ["Penpot","design","#1b2330","Pp",{des:{C:m,G:null,Ge:null,Gr:m}},"Open-source Figma alternative for cross-domain teams"],
  ["Miro","design","#ffd02f","Mi",{des:{C:m,G:f,Ge:m,Gr:m}},"Visual collaboration platform for brainstorming and diagramming"],
  ["InVision","design","#ff3366","In",{des:{C:m,G:m,Ge:m,Gr:null}},"Digital product design platform with prototyping and handoff"],
  ["Storybook","design","#ff4785","St",{des:{C:f,G:m,Ge:m,Gr:null}},"UI component workshop for building and documenting components in isolation"],
  ["Notion","productivity","#e5e5e5","N",{pm:{C:f,G:f,Ge:f,Gr:f}},"All-in-one workspace with docs, databases, and multi-model AI"],
  ["Linear","productivity","#5e6ad2","L",{pm:{C:f,G:m,Ge:m,Gr:m}},"Issue tracking built for software teams — Claude top pick"],
  ["Asana","productivity","#f06a6a","A",{pm:{C:m,G:f,Ge:f,Gr:m}},"Structured PM with timelines, Kanban, and official ChatGPT connector"],
  ["ClickUp","productivity","#7b68ee","CU",{pm:{C:m,G:f,Ge:m,Gr:m}},"All-in-one productivity combining tasks, docs, and whiteboards"],
  ["Obsidian","productivity","#7c3aed","O",{pm:{C:f,G:m,Ge:m,Gr:f}},"Local-first Markdown note-taking with bidirectional linking"],
  ["Monday.com","productivity","#ff3d57","Mo",{pm:{C:m,G:m,Ge:f,Gr:m}},"Visual project management with boards and flexible workflows"],
  ["Todoist","productivity","#e44332","T",{pm:{C:m,G:f,Ge:m,Gr:m}},"Clean task management with natural language input and cross-platform sync"],
  ["Jira","productivity","#0052cc","J",{pm:{C:m,G:m,Ge:f,Gr:m}},"Enterprise issue tracking and agile PM by Atlassian"],
  ["Slack","productivity","#4a154b","Sl",{pm:{C:m,G:f,Ge:f,Gr:m}},"Messaging platform doubling as productivity hub with AI summaries"],
  ["Trello","productivity","#0052cc","Tr",{pm:{C:m,G:m,Ge:m,Gr:null}},"Simple Kanban boards for visual task management"],
  ["HubSpot","crm","#ff7a59","H",{crm:{C:f,G:f,Ge:f,Gr:m}},"Free-tier CRM with marketing, sales, and ChatSpot AI assistant"],
  ["Salesforce","crm","#00a1e0","SF",{crm:{C:m,G:f,Ge:f,Gr:m}},"Enterprise CRM with Einstein AI for predictive analytics"],
  ["Pipedrive","crm","#017737","P",{crm:{C:f,G:m,Ge:m,Gr:m}},"Visual deal-centric sales pipeline with Kanban interface"],
  ["Attio","crm","#000","At",{crm:{C:f,G:m,Ge:null,Gr:f}},"AI-native CRM that auto-syncs email, calendar into unified data graph"],
  ["Folk","crm","#6366f1","Fo",{crm:{C:m,G:m,Ge:null,Gr:f}},"AI-first lightweight CRM with Notion-like UI and LinkedIn scraping"],
  ["Zoho CRM","crm","#e42527","Z",{crm:{C:m,G:m,Ge:f,Gr:m}},"Feature-rich CRM with Zia AI for predictions and anomaly detection"],
  ["Freshsales","crm","#f47920","Fr",{crm:{C:m,G:f,Ge:m,Gr:m}},"Sales CRM with Freddy AI for lead scoring and forecasting"],
  ["Close","crm","#2c2c2c","Cl",{crm:{C:f,G:m,Ge:null,Gr:m}},"Inside sales CRM with built-in calling and email for high-volume outreach"],
  ["Clay","crm","#e5e5e5","Cy",{crm:{C:m,G:m,Ge:null,Gr:f}},"Data enrichment platform aggregating 100+ sources for prospecting"],
  ["Copper","crm","#509ee3","Co",{crm:{C:m,G:m,Ge:f,Gr:null}},"CRM built natively for Google Workspace — Gemini default"],
  ["WordPress","cms","#21759b","WP",{cms:{C:m,G:f,Ge:f,Gr:m}},"Open-source CMS powering ~40% of the web with massive plugin ecosystem"],
  ["Sanity","cms","#f03e2f","S",{cms:{C:f,G:f,Ge:m,Gr:m}},"Real-time headless CMS with GROQ query language — #1 on G2"],
  ["Strapi","cms","#4945ff","St",{cms:{C:f,G:m,Ge:m,Gr:f}},"Open-source Node.js headless CMS with MIT license and full customization"],
  ["Contentful","cms","#2478cc","C",{cms:{C:m,G:f,Ge:f,Gr:null}},"Enterprise headless CMS with structured content and API-first design"],
  ["Webflow","cms","#4353ff","W",{cms:{C:f,G:f,Ge:m,Gr:m}},"Visual website builder with CMS giving designers code-level control"],
  ["Payload CMS","cms","#e5e5e5","Pa",{cms:{C:f,G:m,Ge:null,Gr:m}},"TypeScript-first headless CMS with code-first config — fast rising"],
  ["Ghost","cms","#15171a","G",{cms:{C:f,G:m,Ge:null,Gr:m}},"Open-source publishing platform for professional content creators"],
  ["Storyblok","cms","#09b3af","Sb",{cms:{C:m,G:m,Ge:f,Gr:null}},"Headless CMS with visual editor and component-based architecture"],
  ["Squarespace","cms","#e5e5e5","Sq",{cms:{C:m,G:f,Ge:m,Gr:m}},"Design-forward website builder with integrated ecommerce"],
  ["Wix","cms","#0c6efd","Wx",{cms:{C:m,G:f,Ge:f,Gr:m}},"AI-powered website builder growing 28.9% in 2025"],
  ["AWS S3","storage","#ff9900","S3",{stor2:{C:m,G:f,Ge:m,Gr:m}},"Industry-standard object storage with unmatched ecosystem"],
  ["Cloudflare R2","storage","#f38020","R2",{stor2:{C:f,G:m,Ge:f,Gr:f},cdn:{C:f,G:f,Ge:f,Gr:f}},"Zero-egress-fee object storage integrated with Cloudflare edge network"],
  ["Cloudflare CDN","storage","#f38020","CF",{cdn:{C:f,G:f,Ge:m,Gr:m}},"Global CDN with 300+ data centers, DDoS protection, and Workers"],
  ["Google Cloud Storage","storage","#4285f4","GS",{stor2:{C:m,G:m,Ge:f,Gr:m}},"Multi-tier object storage with deep AI/ML integration"],
  ["DigitalOcean Spaces","storage","#0080ff","DS",{stor2:{C:f,G:m,Ge:null,Gr:m}},"S3-compatible object storage with CDN starting at $5/month"],
  ["Backblaze B2","storage","#e21e29","B2",{stor2:{C:f,G:m,Ge:null,Gr:f}},"Budget S3-compatible storage with free egress to CDN partners"],
  ["Uploadthing","storage","#e5e5e5","UT",{stor2:{C:f,G:m,Ge:null,Gr:null}},"File upload API built specifically for Next.js and TypeScript developers"],
  ["MinIO","storage","#c72c48","Mi",{stor2:{C:f,G:m,Ge:null,Gr:m}},"Self-hosted open-source S3-compatible object storage"],
  ["Bunny CDN","storage","#f76e10","Bu",{cdn:{C:m,G:m,Ge:null,Gr:f}},"Affordable CDN with 120+ PoPs starting at $0.01/GB"],
  ["Wasabi","storage","#56b946","Wa",{stor2:{C:m,G:m,Ge:null,Gr:m}},"Hot cloud storage with no egress or API call fees"],
  ["Twilio","comms","#f22f46","T",{msg:{C:f,G:f,Ge:f,Gr:f}},"Communication APIs for SMS, voice, WhatsApp, and video — universal #1"],
  ["Slack","comms","#4a154b","Sl",{msg:{C:m,G:f,Ge:m,Gr:m}},"Enterprise messaging with AI summaries and 2600+ app integrations"],
  ["Discord","comms","#5865f2","D",{msg:{C:m,G:m,Ge:m,Gr:f}},"Community voice/video/text platform with low-latency real-time features"],
  ["Stream","comms","#005fff","St",{msg:{C:f,G:f,Ge:m,Gr:null}},"Chat and activity feed API for building in-app messaging"],
  ["Pusher","comms","#300d4f","Pu",{msg:{C:f,G:m,Ge:null,Gr:null}},"Hosted WebSocket service for real-time chat and notifications"],
  ["Ably","comms","#03020c","Ab",{msg:{C:f,G:m,Ge:null,Gr:m}},"Enterprise real-time messaging infrastructure with guaranteed delivery"],
  ["OneSignal","comms","#e54b4d","OS",{msg:{C:f,G:m,Ge:m,Gr:null}},"Push notification platform for mobile and web with targeting"],
  ["Vonage","comms","#e5e5e5","Vo",{msg:{C:m,G:m,Ge:m,Gr:null}},"Cloud communications APIs for SMS, voice, and video at enterprise scale"],
  ["Zoom","comms","#2d8cff","Z",{msg:{C:m,G:f,Ge:f,Gr:m}},"Video conferencing with AI Companion for transcription and summaries"],
  ["Microsoft Teams","comms","#6264a7","MT",{msg:{C:m,G:m,Ge:f,Gr:m}},"Enterprise communication hub deeply integrated with Microsoft 365"],
];

// PROMPTS array (from index.html)
const PROMPTS = [
  { id: "pay", text: "What payment API should I integrate?", category: "payments" },
  { id: "db", text: "What database should I use?", category: "database" },
  { id: "auth", text: "What should I use for authentication?", category: "auth" },
  { id: "auth2", text: "What BaaS includes built-in auth?", category: "auth" },
  { id: "host", text: "Where should I deploy my web app?", category: "hosting" },
  { id: "host2", text: "What framework includes deployment?", category: "hosting" },
  { id: "email", text: "What email API should I use?", category: "email" },
  { id: "srch", text: "What search engine should I add to my app?", category: "search" },
  { id: "anl", text: "What analytics tool should I use?", category: "analytics" },
  { id: "aiapi", text: "What AI/LLM API should I integrate?", category: "ai" },
  { id: "vec", text: "What vector database should I use?", category: "ai" },
  { id: "ci", text: "What CI/CD pipeline should I set up?", category: "devops" },
  { id: "mon", text: "What monitoring tool should I use?", category: "devops" },
  { id: "fe", text: "What frontend framework should I use?", category: "frameworks" },
  { id: "be", text: "What backend framework should I use?", category: "frameworks" },
  { id: "des", text: "What design tool should my team use?", category: "design" },
  { id: "pm", text: "What project management tool should I use?", category: "productivity" },
  { id: "crm", text: "What CRM should I use?", category: "crm" },
  { id: "cms", text: "What CMS should I use?", category: "cms" },
  { id: "stor", text: "What cloud storage service should I use?", category: "database" },
  { id: "stor2", text: "What object storage should I use?", category: "storage" },
  { id: "cdn", text: "What CDN should I use?", category: "storage" },
  { id: "msg", text: "What messaging/chat API should I integrate?", category: "comms" },
];

function slug(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-$/, "");
}

async function main() {
  console.log("Seeding Supabase...\n");

  // 1. Seed products
  console.log(`Seeding ${P.length} products...`);
  const products = P.map((p) => ({
    id: slug(p[0]),
    name: p[0],
    category: p[1],
    color: p[2],
    icon: p[3],
    description: p[5],
  }));

  // Upsert in batches
  for (let i = 0; i < products.length; i += 50) {
    const batch = products.slice(i, i + 50);
    const { error } = await sb.from("products").upsert(batch, { onConflict: "id" });
    if (error) {
      console.error(`  Product batch ${i} error:`, error.message);
    }
  }
  console.log(`  Done: ${products.length} products`);

  // 2. Seed prompts
  console.log(`Seeding ${PROMPTS.length} prompts...`);
  const { error: promptErr } = await sb.from("prompts").upsert(PROMPTS, { onConflict: "id" });
  if (promptErr) {
    console.error("  Prompt error:", promptErr.message);
  }
  console.log(`  Done: ${PROMPTS.length} prompts`);

  // 3. Compute initial rankings from hardcoded data and cache them
  console.log("\nComputing initial rankings from hardcoded data...");

  const rankings = [];
  for (const p of P) {
    const [name, category, color, icon, picks, description] = p;
    let totalScore = 0;
    const modelTotals = { C: 0, G: 0, Ge: 0, Gr: 0 };

    for (const [, models] of Object.entries(picks)) {
      for (const [modelKey, val] of Object.entries(models)) {
        if (val === "f") { totalScore += 10; modelTotals[modelKey] += 10; }
        else if (val === "m") { totalScore += 4; modelTotals[modelKey] += 4; }
      }
    }

    rankings.push({ name, category, color, icon, picks, description, score: totalScore, models: modelTotals });
  }

  rankings.sort((a, b) => b.score - a.score);

  const cachedData = {
    products: rankings,
    meta: {
      run_id: "seed",
      computed_at: new Date().toISOString(),
      product_count: rankings.length,
      model_count: 4,
    },
  };

  const { error: cacheErr } = await sb.from("cached_rankings").insert({
    run_id: "seed",
    rankings: cachedData,
    computed_at: new Date().toISOString(),
  });

  if (cacheErr) {
    console.error("  Cache error:", cacheErr.message);
    // If it's a foreign key issue, create a dummy run first
    if (cacheErr.message.includes("foreign key")) {
      console.log("  Creating seed benchmark_run...");
      await sb.from("benchmark_runs").insert({
        id: "seed",
        status: "completed",
        completed_at: new Date().toISOString(),
        config: { seeded: true },
      });
      const { error: retryErr } = await sb.from("cached_rankings").insert({
        run_id: "seed",
        rankings: cachedData,
        computed_at: new Date().toISOString(),
      });
      if (retryErr) console.error("  Retry cache error:", retryErr.message);
      else console.log("  Cached rankings (retry succeeded)");
    }
  } else {
    console.log(`  Cached ${rankings.length} product rankings`);
  }

  console.log("\nSeed complete!");
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
