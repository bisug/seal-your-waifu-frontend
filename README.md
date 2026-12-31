# Seal Your Waifu Frontend

Telegram Mini App frontend for Seal Your Waifu. Built with React + TypeScript + Tailwind CSS + Vite, powered by Bun.

Backend repo: https://github.com/bisug/seal-your-waifu-backend  
Backend (Heroku): `pumpkinpie`

## Stack

- Bun (package manager, scripts, fmt/lint)
- Vite 8
- React 19
- TypeScript
- Tailwind CSS v4

## Configure

Edit `public/assets/config.js`:

```js
window.SEAL_CONFIG = {
  API_PREFIX: "v1_7b82",
  API_BASE: "https://pumpkinpie-9ba994f4b9d3.herokuapp.com",
  TIMEOUT_MS: 8000,
  ...(window.SEAL_CONFIG || {}),
};
```

Rules:
- `API_BASE` = backend public HTTPS origin (no trailing slash required).
- `API_PREFIX` must match backend `API_VERSION_PREFIX`.
- Do not put secrets here; this file is public.

## Local development

```bash
bun install
bun run dev
```

## Checks

```bash
bun run typecheck
bun run lint
bun run fmt:check
bun run check
```

## Build

```bash
bun run build
bun run preview
```

Build output: `dist/`.

## Deploy (Cloudflare Pages)

Recommended settings:

- Framework preset: `None` / `Vite` (either works with explicit commands)
- Build command: `bun install && bun run build`
- Build output directory: `dist`
- Root directory: *(repo root)*

After deploy:

1. Copy the Pages URL (e.g. `https://<project>.pages.dev`).
2. Set backend Heroku config var `WEB_APP_URL` to that exact HTTPS origin.
3. Set BotFather Mini App URL to that same Pages URL.
4. Confirm frontend `API_BASE` points to the backend and `API_PREFIX` matches backend.

Detailed steps: [docs/deploy-cloudflare-pages.md](docs/deploy-cloudflare-pages.md)

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| API calls fail | Check `API_BASE`, backend `/healthz`, and CORS (`WEB_APP_URL` on backend). |
| 404 on API calls | `API_PREFIX` mismatch with backend `API_VERSION_PREFIX`. |
| Telegram auth fails | Open from Telegram Mini App; verify backend `WEB_APP_URL` and bot tokens. |
| Old UI after deploy | Purge Cloudflare cache / hard refresh. |
