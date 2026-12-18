# Deploying Quvlox Splitter

Nothing here has been run. No Cloudflare project exists and nothing is deployed.
Two pieces: a Worker that fetches the tarball, and a Pages project that serves the app.

## What each piece needs

Worker (`src/worker/index.ts`)
- Bundled by Wrangler, no build step of its own; it imports from `src/domain` and `src/data`.
- No KV, D1, R2 or queues. No secrets. The token arrives per request in an Authorization header.
- One environment variable: `ALLOWED_ORIGIN` — the Pages URL. Without it the Worker echoes
  whatever Origin it is given, which is fine for local dev and wrong in production.
- Free plan limits that matter: 100,000 requests/day, 10 ms CPU per request. The Worker now
  streams the tarball instead of buffering it, so memory stays flat and CPU is one pass-through.
  Requests are chunked by the browser; a 1 MB/s repo download does not spend CPU time waiting.

Pages
- Build command `npm run build`, output directory `dist`.
- One environment variable at build time: `VITE_API_BASE` — the Worker URL. Vite inlines it,
  so changing it requires a rebuild.

## Steps, in order

1. `npx wrangler login` (or set `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID`).
2. `npx wrangler deploy --config wrangler.toml` → prints the Worker URL, either
   `https://quvlox-splitter-api.<account>.workers.dev` or a custom route.
3. `npx wrangler pages deploy dist --project-name quvlox-splitter` → prints the Pages URL.
   (Or connect the repo in the dashboard and let Pages run `npm run build`.)
4. Set `ALLOWED_ORIGIN` on the Worker to that Pages URL and redeploy:
   `npx wrangler deploy --config wrangler.toml --var ALLOWED_ORIGIN:https://<pages-host>`.
5. Set `VITE_API_BASE` for the Pages build to the Worker URL, then rebuild and redeploy.
6. Check in the browser: split a public repo, then a private one with a token.

## wrangler.toml

```toml
name = "quvlox-splitter-api"
main = "src/worker/index.ts"
compatibility_date = "2026-12-01"

[vars]
ALLOWED_ORIGIN = "http://localhost:5173"
```

## What a deploy needs from him, in the order he hits it

1. A Cloudflare account to use, and whether the Worker and the Pages project go under his
   personal account or the studio's. The account decides everything below.
2. A login for that account: either `wrangler login` in a browser he controls, or an API token
   with Workers Scripts:Edit, Pages:Edit and Account Settings:Read plus the account ID.
3. A name: `quvlox-splitter` for Pages, `quvlox-splitter-api` for the Worker, or his own.
4. A hostname decision: the free `*.workers.dev` and `*.pages.dev` names, or a custom domain
   such as splitter.quvlox.studio. A custom domain needs the DNS zone in that same account,
   and it changes the two values that must match (Pages URL in ALLOWED_ORIGIN, Worker URL in
   VITE_API_BASE), so it is worth settling before step 1 rather than after.
5. Whether Pages deploys from a Git repo (needs a new repository and a build command) or from
   a local `wrangler pages deploy dist`. Git-connected is better for him long term; direct
   upload is faster today and needs no repo.
6. Confirmation that the token copy on screen is what he wants: "Sent through our Worker to
   GitHub for this run. Never stored."
