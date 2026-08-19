# TubeOps

A Vercel-ready YouTube operations dashboard for public channel analytics, publishing checklists, and authorized proxy-fleet management.

> TubeOps deliberately does **not** automate or manufacture views, likes, comments, watch time, or subscribers. Those features violate platform rules and produce misleading engagement. This fork replaces the original download-style repository with a transparent web application for legitimate channel operations.

## What changed

The inherited repository contained mismatched, generated source files and encrypted payload-like files that did not form a runnable application. They have been removed. This project is now a typed Next.js app with:

- **Overview dashboard** — channel metrics, performance trends, recent content, and infrastructure health.
- **Public YouTube sync** — optional server-side YouTube Data API integration using a channel ID.
- **Content workspace** — searchable publishing statuses and quality indicators.
- **Advanced proxy control plane** — HTTP, HTTPS, and SOCKS5 gateway records; credentials; regions; tags; provider metadata; rotation weights; concurrency; sticky-session capability; health state; bulk import; credential-free export; and safe route previews.
- **Rotation policies** — round robin, lowest latency, weighted, and geo-priority selection with cooldown, failover, region, concurrency, and DNS guardrails.
- **Safe gateway validation** — config validation by default, with optional allowlisted TCP/TLS gateway reachability checks. The checker never sends a request through the proxy.
- **Responsible workflows** — human-reviewed metadata, publishing, retention-review, and comment-triage checklists.
- **Local-first demo** — works immediately with realistic demo data and persists workspace settings in the current browser.
- **Responsive UI** — desktop, tablet, and mobile layouts with accessible controls and reduced-motion support.

## Stack

- Next.js 16 App Router
- React 19 + TypeScript
- Lucide icons
- Plain responsive CSS
- Vitest

## Run locally

Requirements: Node.js 20.9 or newer.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Quality checks:

```bash
npm run lint
npm test
npm run build
npm audit
```

## Deploy to Vercel

### Vercel dashboard

1. Import this GitHub repository into [Vercel](https://vercel.com/new).
2. Keep the detected framework as **Next.js**.
3. Add the optional environment variables below.
4. Deploy. No build overrides are required.

### Vercel CLI

```bash
npm i -g vercel
vercel
vercel --prod
```

The project uses standard Next.js routes and needs no `vercel.json`.

## Environment variables

Copy `.env.example` to `.env.local` for development. Add the same values under **Vercel → Project → Settings → Environment Variables**.

### `YOUTUBE_API_KEY` (optional)

Enables live public channel statistics and latest-upload data.

1. Create or select a Google Cloud project.
2. Enable **YouTube Data API v3**.
3. Create an API key.
4. Restrict the key to the YouTube Data API and, where suitable, your deployment environment.
5. Set `YOUTUBE_API_KEY` in Vercel.

TubeOps accepts a 24-character channel ID beginning with `UC`. The key stays on the server; it is not exposed to browser code.

### `PROXY_CHECK_ALLOWLIST` (optional)

A comma-separated list of **exact gateway hostnames** that the deployment is allowed to check:

```env
PROXY_CHECK_ALLOWLIST=gateway.provider.example,backup.provider.example
```

Behavior:

- Empty/unset: the endpoint validates gateway syntax only.
- Configured: the endpoint resolves only exact allowlisted hostnames, rejects private/reserved addresses, and attempts a five-second TCP connection. HTTPS gateways use a verified TLS handshake.
- The checker does **not** authenticate to a proxy, tunnel traffic, fetch arbitrary URLs, or accept arbitrary targets.

This design avoids turning a public Vercel function into an open proxy checker or SSRF primitive. For production, also put the dashboard behind your organization’s authentication layer.

## Proxy import formats

One gateway per line; comments beginning with `#` are ignored.

```text
https://user:password@gateway.example.com:8443
socks5://gateway.example.com:1080
gateway.example.com:8080:user:password
gateway.example.com:8080
```

For lines without a scheme, choose the fallback protocol in the import dialog.

### Credential handling

- Proxy passwords exist only in React memory for the current page session.
- Passwords are removed before writing gateway records to `localStorage`.
- Passwords are excluded from exports and activity records.
- The built-in reachability endpoint does not receive or use passwords.

Browser-local storage is convenient for a single-user deployment, not a shared secrets vault. For multi-user production use, add authentication and an encrypted server-side database or a dedicated secrets manager.

## API routes

| Route | Method | Purpose |
| --- | --- | --- |
| `/api/youtube/channel?id=UC…` | `GET` | Fetch public channel and latest-upload statistics from YouTube Data API v3. |
| `/api/proxy-check` | `POST` | Validate gateway configuration; optionally check an allowlisted gateway socket. |

## Data and privacy model

- Demo/channel state, gateway metadata, policies, workflows, and the last 100 activity entries are browser-local.
- YouTube API keys stay in Vercel server environment variables.
- Proxy passwords are never persisted by this app.
- No audience interactions are performed.
- No request payload or browsing traffic is logged.

## Project structure

```text
app/
  api/proxy-check/        # allowlisted gateway reachability
  api/youtube/channel/    # YouTube Data API integration
  globals.css             # visual system and responsive layout
components/
  dashboard-shell.tsx     # interactive dashboard and dialogs
lib/
  data.ts                 # demo workspace
  proxy.ts                # parser, exporter, and routing helpers
  proxy.test.ts           # helper tests
  types.ts                # shared domain types
```

## Production follow-ups

Before using TubeOps for a team:

1. Add SSO/authentication (for example, Auth.js or a Vercel access policy).
2. Move shared configuration to Postgres/KV and encrypt gateway secrets with a managed KMS.
3. Add per-user authorization and server-side audit retention.
4. Add rate limiting to API routes.
5. Keep `PROXY_CHECK_ALLOWLIST` narrow and provider-owned.
6. Review YouTube API Services Terms and proxy-provider terms for your use case.

## License

No license was present in the inherited repository. Add an explicit license before redistributing this fork.
