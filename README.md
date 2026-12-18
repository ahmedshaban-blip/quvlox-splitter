# Quvlox Splitter

Turn a GitHub repository into LLM-ready part files in the browser, with the same
output as `repo_splitter.py` and a verification pass before anything is downloadable.

## Run it locally

```bash
npm install
node tools/dev-server.ts          # Worker on http://127.0.0.1:8787
npx vite --port 5173              # app on http://127.0.0.1:5173 (proxies /api)
```

Open http://127.0.0.1:5173, paste a public GitHub URL, leave the branch empty for the
default branch, and press Split repository.

Private repositories are on by default (`VITE_ENABLE_PRIVATE_REPOS=false` hides the
token field). The token goes to GitHub through the Worker for one request: the Worker
has to hold it to reach codeload, so the copy on screen says exactly that.

## Test

```bash
npm test                          # 32 domain and data tests, node --test
node tools/e2e.ts                 # browser run against a live dev server
node tools/token-audit.ts         # network capture around the token field
```

## What it guarantees

- A file is only split when it alone is bigger than the chunk; then it gets parts of
  its own, cut on line breaks and labelled `1/3`, `2/3`, like the script.
- Nothing is dropped: every file it read appears in the manifest, and the parts are
  re-read and hashed before the download buttons appear.
- Same repository, branch and chunk give the same parts, byte for byte.

## Layout

Clean architecture, feature based, one component per file, no file over 150 lines.

- `src/domain` — entities, values, ports, services. No browser, no network, no React.
- `src/data` — GitHub fetch, tar.gz reader, zip writer, and the Worker's browser client.
- `src/presentation` — screens, components, the split state machine, formatting.
- `src/worker` — the Cloudflare Worker entry: one POST, one tarball, no storage.

## Matching the script

`node tools/split-cli.ts --tarball <file> --out <dir> --slug owner/name --commit <sha>
[--branch b] [--chunk n] [--lib-prefix lib/]` runs the pipeline without a browser, which
is how the byte-for-byte comparison against `repo_splitter.py` is done.

Part files, `manifest.md`, `binary-files.txt` and every per-part download are byte
identical to the script. `manifest.json` differs in exactly three fields that cannot
match across machines: `generated_at` (the run's clock), `source` (his local temp path)
and `tool` (the generator's own name). `summary.txt` differs in its first line only,
which names the tool.

## Private repositories

A browser cannot fetch codeload directly: codeload sends `access-control-allow-origin`
for github.com only, so a cross-origin tarball request fails. That is why the Worker
fetches the tarball, and why a private repo means the Worker holds the token for the
length of one request. The token is never stored, logged, or put in a URL, but the
Worker does see it, and the input screen says so.

Measured with a dummy token and Chrome's network capture (`node tools/token-audit.ts`):
one token-bearing request, to our own Worker; nothing in localStorage, sessionStorage or
IndexedDB; nothing in the Worker log.
