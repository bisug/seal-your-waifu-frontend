# Seal Your Waifu Frontend

Static Telegram Mini App for Seal Your Waifu. No build step.

## Configure
Edit `assets/config.js`:
- `API_BASE`: backend URL (Heroku `pumpkinpie`)
- `API_PREFIX`: must match backend `API_VERSION_PREFIX`

## Local check
```bash
bun test
python -m http.server 8123 --bind 127.0.0.1
```

## Deploy (Cloudflare Pages)
- Framework preset: None
- Build command: *(none)*
- Build output directory: `.`
- Set production domain and put that URL in backend `WEB_APP_URL`.

Backend repo: `seal-your-waifu-backend`.