# First Lady Creations — Deployment

## Environments

| Environment | Purpose | Who ships |
| --- | --- | --- |
| Working site | Dev server on port 3000, managed by the platform. Edits hot-reload instantly. | Engineer — check work here. |
| Live site | What the public sees. | Lead only, via a successful publish. |

Nothing reaches the public until the lead publishes. The team does not run
`publish` or `start` scripts against the working site: that replaces the working
server and breaks it.

## Environment variables

Secrets live in the owner's Settings → Secrets and arrive as environment variables
in **both** environments. Never commit them, never put them in a `.env` file —
`.env` is not published, so a value that only lives there is missing in production.

| Variable | Required by | Current state |
| --- | --- | --- |
| `DATABASE_URL` | Custom-order intake (insert `order_requests`). | **Unset.** The intake cannot store anything until the lead provisions the database. |
| Stripe keys (e.g. `STRIPE_SECRET_KEY`) | Checkout / deposits — post-MVP. | **Unset.** No payments code is in the tree. |

Rules that keep this simple:

- Read secrets with `process.env.NAME` in **server-only** code (a `createServerFn`
  handler or `src/routes/api/*`). Never in a component, never in client code.
- Values read at build time (`import.meta.env`, anything `VITE_*`) are baked into
  the bundle and only change on the next publish. Secrets therefore must not be
  `VITE_*` names.
- Check one is present without printing it:
  `test -n "$DATABASE_URL" && echo set`.
- Saving or deleting a secret restarts the live site with the new value within
  seconds — no publish needed for server-side reads.

## Build and serve

The site is a standard TanStack Start app; the platform builds and runs it with the
scripts already in `package.json`. Do not replace them.

```bash
bun install          # restore dependencies from bun.lock
bun run build        # vite build → dist/client (assets) + dist/server/server.js (SSR handler)
bun run start        # bun run serve.ts → 0.0.0.0:3000
```

- `serve.ts` pins `PORT=3000` and `HOST=0.0.0.0` on purpose: the public URL is
  reverse-proxied to port 3000, and Bun auto-loads `.env`, so honouring
  `process.env.PORT` would let a stray value move the site off the proxied port.
- `idleTimeout` is 255s. Keep that line: with Bun's 10s default a handler that waits
  on an external service dies mid-flight and the visitor gets an empty 502.
- Static assets are served from `dist/client` first; everything else goes to the SSR
  handler.
- Runtime logs are written to `.run/` (gitignored).
- `vite.config.ts` denies serving `.env*`, key material, `.run/` and `.git/`, and
  only allows files inside the site directory. Keep those settings when editing it.

`dist/`, `node_modules/`, `.run/`, `.tanstack/` and the generated
`src/routeTree.gen.ts` are gitignored — a clean clone is rebuilt by the three
commands above, nothing is lost.

## Version control and export

- Canonical repository: `https://github.com/ReaperAIOmega/Flc`, added as `origin`.
  It exists but is empty, and **this team has no GitHub credential yet**, so
  nothing is pushed. The local repo is the source of truth.
- `main` holds the site and these docs. `feat/frontend` and `feat/integration` are
  working branches cut from it: frontend for pages, photography and brand polish;
  integration for the intake, database and payments work.
- A full offline copy, all branches included, is exported with:

  ```bash
  git bundle create /home/team/shared/exports/flc-canonical.bundle --all
  ```

## Recovery

**Rebuild the repo from the bundle** (new computer, wiped disk, or a fresh clone
before GitHub access exists):

```bash
git clone /home/team/shared/exports/flc-canonical.bundle flc-site
cd flc-site
git remote add origin https://github.com/ReaperAIOmega/Flc
bun install
bun run build
bun run start
```

Cloning a bundle creates its own `origin` pointing at the bundle file; re-point it
as above. Verify the bundle is intact first with
`git bundle verify /home/team/shared/exports/flc-canonical.bundle`.

**Working site won't start.**

1. `free -m`, `df -h`, `ps aux` — an exhausted disk or memory looks like a dead
   server, and `bun install` on a full disk fails in confusing ways. Clear
   `dist/`, `node_modules/` and old logs to reclaim space, then reinstall.
2. Port 3000 held by a stale process: `lsof -iTCP:3000 -sTCP:LISTEN`. `serve.ts`
   frees the port itself on start; a leftover process is safe to stop.
3. Build fails on a missing `src/routeTree.gen.ts`: it is generated — run
   `bun run build` (or the dev server) to regenerate, don't hand-write it.
4. Still failing after cleanup and a fresh terminal: restart the computer. Files in
   `/home` survive; processes do not.

**Site up but the intake fails.** Check `DATABASE_URL` is set
(`test -n "$DATABASE_URL" && echo set`) and that the database is reachable. Without
it the form must show a clear "request not sent" message — never a fake success.

**Lost secrets.** They are held in Settings → Secrets, not in the repo. Re-save the
value there; the live site picks it up within seconds. There is nothing to restore
from git.

**Git refuses the repo** ("dubious ownership") — the `.git` directory is owned by a
different user than the shell. Add the exception once:

```bash
git config --global --add safe.directory /home/team/shared/site
```
