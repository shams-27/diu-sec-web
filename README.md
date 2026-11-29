# DIU SEC Web

Vanilla React + Vite SPA for DIU SEC.

## Local development

Requires Node 22+ and pnpm. From this directory:

```bash
pnpm install
pnpm dev                 # http://localhost:5173
```

Copy `.env.example` to `.env` if needed. `VITE_API_URL` is empty by default, so the Vite `/api` proxy forwards requests to the API on `http://localhost:4000`. An absolute origin needs CORS on the API or a deployment proxy.

`@diu-sec/contracts` is a local `file:../diu-sec-api/src/packages/contracts` dependency; keep `diu-sec-api` as a sibling repo before installing. It is the single validator source shared by both repos.

Commands: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm e2e` (starts the API and web servers), `pnpm build`.

Bootstrap repos are local only: no remote or commit is part of this bootstrap.
