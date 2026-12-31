# Seal Your Waifu Frontend

Static Telegram Mini App for Seal Your Waifu. No build step.

Backend repo: https://github.com/bisug/seal-your-waifu-backend  
Backend (Heroku): `pumpkinpie`

## What this is

- Plain HTML/CSS/JS frontend served as static files.
- Calls backend API using `assets/config.js`.
- Authenticates with Telegram WebApp init data via backend.

## Configure

Edit `assets/config.js`:

```js
window.SEAL_CONFIG = {
  API_PREFIX: 'v1_7b82',
  API_BASE: 'https://pumpkinpie-9ba994f4b9d3.herokuapp.com',
  TIMEOUT_MS: 8000,
  ...(window.SEAL_CONFIG || {}),
};
```

Rules:
- `API_BASE` = backend public HTTPS origin (no trailing slash required).
- `API_PREFIX` must match backend `API_VERSION_PREFIX`.
- Do not put secrets here; this file is public.

## Local development

Run tests:

```bash
bun test
```

Serve locally:

```bash
python -m http.server 8123 --bind 127.0.0.1
```

Open `http://127.0.0.1:8123`.

For full Telegram Mini App auth behavior, test through Telegram with real backend config.

## Deploy (Cloudflare Pages)

Cloudflare Pages project should point to this repo.

Recommended settings:

- Framework preset: `None`
- Build command: *(empty)*
- Build output directory: `.`
- Root directory: *(repo root)*

No environment variables required for the static build.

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
