# Lift Log online AI Coach API

This Cloudflare Worker is the secure server-side API for the static GitHub Pages app. The OpenAI API key is stored as a Worker secret and is never placed in the browser or repository.

## Deploy

1. Create/sign in to a Cloudflare account and install Wrangler locally: `npm install -g wrangler`.
2. From this directory, run `wrangler login`.
3. Add your provider key as a secret: `wrangler secret put OPENAI_API_KEY`.
4. Deploy: `wrangler deploy`.
5. Copy the resulting `https://lift-log-ai-coach.<your-subdomain>.workers.dev` URL.
6. In Lift Log, open **Ask Coach → Settings**, paste that URL, and save.

GitHub Pages cannot securely store API keys or run this backend. A Cloudflare account and an OpenAI API account with API billing enabled are required. ChatGPT subscriptions do not include API usage.

## Configuration

- `OPENAI_API_KEY`: required Worker secret.
- `OPENAI_MODEL`: optional model name in `wrangler.toml`; defaults to `gpt-4.1-mini`.
- CORS permits only `https://dusanmilivojevic.github.io`.
- `GET /api/health` reports whether the server secret exists.
- `POST /api/chat` accepts a question, recent conversation turns and optional user-authorized workout context.

The app stores the Worker URL and Coach conversation locally. Workout history sharing is off by default and can be enabled in Coach settings. It sends at most 100 recent exercise log entries, up to 12 completed sets per entry. It does not send name, email, location or account identifiers.

## Limits

The in-memory per-IP throttle is a basic abuse guard, not a durable global quota. For public production use, consider Cloudflare Turnstile and a Durable Object/KV-backed rate limit. Never deploy with permissive CORS or expose the Worker secret.
