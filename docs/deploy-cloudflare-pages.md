# Deploy Frontend to Cloudflare Pages

This frontend is a Vite app (Bun build). Backend is separate (Heroku `pumpkinpie`).

## 1. Create Pages project

In Cloudflare Dashboard -> Workers & Pages -> Create -> Pages -> Connect to Git:

- Repository: `bisug/seal-your-waifu-frontend`
- Production branch: `main`

## 2. Build settings

- Framework preset: `None` (or Vite)
- Build command: `bun install && bun run build`
- Build output directory: `dist`

Save and deploy.

## 3. Set backend URL

Before or after deploy, ensure `public/assets/config.js` has:

- `API_BASE`: `https://pumpkinpie-9ba994f4b9d3.herokuapp.com` (or your real Heroku backend URL)
- `API_PREFIX`: value equal to backend `API_VERSION_PREFIX` (`v1_7b82`)

Commit/push changes if you edit config.

## 4. Connect backend CORS/auth

On Heroku backend (`pumpkinpie`), set:

```bash
heroku config:set -a pumpkinpie WEB_APP_URL=https://<your-pages-domain>
```

Use the exact Pages origin (https, no path).

## 5. Set Telegram Mini App URL

In BotFather, set the Mini App / Web App URL to the same Cloudflare Pages URL.

## 6. Verify

- Open Pages URL in browser: static UI loads.
- Open backend `https://<backend>/healthz`.
- Open app inside Telegram: login/session works, API requests succeed.

## Notes

- No secrets in frontend.
- If API prefix changes on backend, update `public/assets/config.js` and redeploy.
- If Pages domain changes, update backend `WEB_APP_URL`.
