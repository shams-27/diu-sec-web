# Deployment — Web

`diu-sec-web` is a static React SPA. nginx serves `dist/` and proxies `/api` and `/uploads` to the Express API in `diu-sec-api`. Deploy the API first; see `docs/deployment.md` in the sibling `diu-sec-api` repo for environment, migrations, uploads volume and cutover details.

## Build

Use Node 22.18+ (or 24+): `scripts/prerender.mjs` natively imports TypeScript, which needs Node's type stripping (added in 22.18 and 23.6).

```bash
SITE_URL=https://sec.example pnpm build
```

`SITE_URL` must come from the shell: `scripts/prerender.mjs` reads `process.env.SITE_URL`, not `.env`, and falls back to `http://localhost:5173` when unset. Use the same public origin as the API's `PUBLIC_SITE_URL`.

The build runs `tsc -b`, `vite build` and the local prerender step. It emits `dist/<route>/index.html` for the 14 public entry paths (`/`, `/committee`, `/wings`, `/events`, `/magazine`, `/hall-of-fame`, `/projects`, `/verify`, `/notices`, `/resources`, `/partners`, `/gallery`, `/faq`, `/contact`), plus `dist/sitemap.xml` and `dist/robots.txt`. The injected metadata is title, description, canonical URL and OpenGraph tags with `/sec_logo.png` as `og:image`. This is metadata prerendering only: dynamic data still comes from the API at runtime, and the build needs no database.

`VITE_API_URL` empty means the Vite dev server proxies `/api` and `/uploads` to `http://localhost:4000`. An absolute origin requires credentialed CORS on the API or a deployment proxy; use the nginx proxy below in production.

## nginx

Serve the built `dist` directory as the static root with an SPA history fallback, and proxy API and upload paths to Express. The proxy must **overwrite** `x-forwarded-for` with the real client IP: shared Postgres rate limiting reads the first value and a client-supplied header would bypass it.

```nginx
server {
    listen 443 ssl;
    server_name sec.example;
    root /srv/diu-sec-web/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /api/ {
        proxy_pass http://127.0.0.1:4000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /uploads/ {
        proxy_pass http://127.0.0.1:4000;
        proxy_set_header X-Forwarded-For $remote_addr;
    }
}
```

Do not use `$proxy_add_x_forwarded_for`: it appends to a client-supplied value. The prerendered `dist/<route>/index.html` files are served ahead of the SPA fallback; admin and dynamic detail routes use the fallback.

## Cutover note

Build with the production `SITE_URL`, then follow the cutover checklist in the API guide: keep both Google callbacks authorized, freeze writes on the Next.js app, migrate and bootstrap-seed the shared database, copy uploads to the new host before switching nginx, smoke-test health/sign-in/join/verify/admin, and retire the old deployment. Auth.js cookies are not migrated — admins sign in again.

## Local verification

```bash
pnpm test && pnpm lint && pnpm typecheck && pnpm build
test -f dist/committee/index.html && test -f dist/sitemap.xml && test -f dist/robots.txt
```
