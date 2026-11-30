# DIU SEC Web

React SPA for the DIU Software Engineering Club platform. It serves the public website and the `/admin` panel, talking to the `diu-sec-api` Express API.

> **Status:** active rewrite target. `diu-sec` is the original Next.js reference app kept for behavior/parity checks during cutover. Production cutover is not authorized until operator inputs and staging GO are complete.

## Stack

| Layer | Choice |
|---|---|
| Framework | React 19 + React Router 7 |
| Build | Vite 8, TypeScript 5 (strict) |
| Styling | Tailwind CSS 4 + local shadcn-style UI components |
| Charts | Recharts |
| QR scan | `html5-qrcode` (dynamic import) |
| PDF/card export | `pdf-lib` + canvas |
| Validation | Zod 3 via shared `@diu-sec/contracts` |
| Tests | Vitest |

## Project Structure

```text
diu-sec-web/
├── public/                  # static assets (fonts, logo, robots base)
├── scripts/
│   └── prerender.mjs        # build-time SEO metadata prerender
├── src/
│   ├── app/                 # router, protected route, SEO helpers
│   ├── features/            # feature pages/components by domain
│   ├── shared/              # shell, ui, api client, form helpers
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css            # Tailwind 4 + design tokens
├── tests/                   # Vitest unit/component tests
├── .env.example
└── vite.config.ts           # /api and /uploads proxied to :4000 in dev
```

## Local Development

Requirements: Node 22+, pnpm, and the sibling repos checked out next to this one:

```text
Projects/
├── diu-sec-api/             # required: API + shared contracts package
├── diu-sec-web/             # this repo
└── diu-sec/                 # optional: Next.js reference app
```

`@diu-sec/contracts` is installed from `../diu-sec-api/src/packages/contracts`. It is the single source for shared validators/schemas; do not duplicate regexes or Zod rules in the web app.

```bash
pnpm install
cp .env.example .env         # optional; defaults work for local dev
pnpm dev                     # http://localhost:5173
```

`VITE_API_URL` is empty by default. In dev, Vite proxies `/api` and `/uploads` to `http://localhost:4000`, so start the API first. An absolute `VITE_API_URL` requires credentialed CORS on the API or a deployment reverse proxy.

## Environment Variables

| Variable | Purpose |
|---|---|
| `VITE_API_URL` | API origin. Leave empty for the Vite dev proxy. Set to the deployed API/proxy origin when needed. |
| `SITE_URL` | Build-time canonical/OG/sitemap origin used by `scripts/prerender.mjs`. Defaults to `http://localhost:5173`. |

Never put secrets in web env files. Browser-exposed `VITE_*` values are public.

## Commands

| Command | Purpose |
|---|---|
| `pnpm dev` | Vite dev server |
| `pnpm build` | TypeScript project build + Vite production build + SEO prerender |
| `pnpm preview` | Preview the production build |
| `pnpm lint` | ESLint |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm test` | Vitest unit tests |

## Verification

Automated Playwright e2e was removed to reduce system resource use (decision #145 in `diu-sec/docs/DECISIONS.md`). Before any production cutover, manually verify:

- Join flow and member card download
- Event registration and admin QR check-in
- Certificate issue, verify, revoke and revoked-PDF behavior
- RBAC denial for restricted admin roles
- Admin sign-out
- 360px and desktop layout
- Visual parity against `diu-sec` at 360×740 and 1440×900

## Deployment Notes

The build outputs static files in `dist/`. Serve `dist/` behind a reverse proxy that also routes `/api` and `/uploads` to the API, or configure `VITE_API_URL` with proper credentialed CORS. SPA routes need fallback to `index.html`.

For the local rehearsal shape, see `diu-sec/docs/deployment.md` and the cutover notes in `diu-sec/docs/superpowers/`.
