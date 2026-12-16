# Anra WhatsApp Platform

Multi-tenant WhatsApp marketing and engagement SaaS demo.

## Run locally

1. In PowerShell, create your local environment file: `Copy-Item .env.example .env`.
2. Replace the security values in `.env`. For step 2, you must fill in:
   - `META_APP_SECRET`: Meta App Dashboard → **Settings** → **Basic** → App Secret.
   - `META_WEBHOOK_VERIFY_TOKEN`: a long random string that you choose; enter exactly the same value in the Meta webhook configuration.
   The WhatsApp phone number ID, WABA ID, and access token are entered on the owner-only Settings page, not in `.env`.
   Keep `NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/api/v1` for local Docker use. This is the browser-facing API address; it must not be `http://api:4000` because the browser cannot resolve Docker service names.
3. Run `docker compose up --build`.
4. Open [http://localhost:3000](http://localhost:3000), create an account, then sign in.

The API health endpoint is [http://localhost:4000/health](http://localhost:4000/health).

## Commands

`npm install`, `npm run lint`, `npm run typecheck`, `npm test`, and `npm run db:seed`.

## Architecture

- `apps/api`: Fastify API, Prisma/PostgreSQL persistence, Redis queue integration.
- `apps/web`: Next.js dashboard.
- `packages/shared`: API contracts, schemas, and shared domain types.

Meta Cloud API connection is added in step 2. Do not commit `.env` or provider tokens.

## Railway deployment

Create separate API and web services from this repository, with each service's root directory set to the repository root. Add Railway PostgreSQL and Redis services and connect them to the API.

- API build: `npm ci && npm run prisma:generate -w @anra/api && npm run build -w @anra/api`
- API start: `npm run prisma:migrate -w @anra/api && npm run start -w @anra/api`
- Web build: `npm ci && npm run build -w @anra/web`
- Web start: `npm run start -w @anra/web`

Set the API's `NODE_ENV=production`, `DATABASE_URL` and `REDIS_URL` from the Railway services. Generate separate strong values for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` (at least 32 characters each) and a 64-character hexadecimal `TOKEN_ENCRYPTION_KEY`. Set `WEB_ORIGIN` to the web service's HTTPS origin and `CORS_ORIGINS` to a comma-separated list of exact allowed web origins. Railway supplies `PORT`. Do not run the demo seed in production.

Set `NEXT_PUBLIC_API_BASE_URL` on the web service **at build time** to the browser-accessible API URL, including `/api/v1`, for example `https://api.example.up.railway.app/api/v1`. Rebuild the web service whenever this value changes. The API health check is `/health`. If using a Meta test number, configure the Meta secrets and use the API's public HTTPS `/api/v1/whatsapp/webhook` URL.

The production refresh cookie uses `SameSite=None; Secure` for separate web and API origins; browsers that block third-party cookies may still prevent refresh. Prefer a common first-party domain when possible. The real WhatsApp outbound adapter and payments are not implemented; see `PRODUCTION_TODO.md` before using live workflows.

## Demo capabilities and modes

- Contacts support E.164 validation, CSV import with row-level errors, workspace-scoped duplicate protection, tags, and recorded opt-in status/source/time.
- Campaign audiences always include opted-in contacts only. Each campaign creates a per-contact status record and debits the workspace wallet at `MESSAGE_PRICE_MINOR_UNITS`.
- Set `WHATSAPP_MODE=mock` (the default) for the demo. Mock campaigns progress to `DELIVERED`; `live` preserves the send record but needs the production Cloud API adapter before it can deliver a real message.
- Keyword flows and AI handoffs create workspace-scoped conversation records. Handoff alerts are saved as outbound alert messages for the configured number; the actual WhatsApp transport and optional email transport remain mock/demo implementations.
- Payments use the mock wallet balance. Razorpay is deliberately not connected.
- Verified inbound referrals create/update workspace-scoped Click-to-WhatsApp ad leads with ad ID, source URL, and headline. The Leads page displays them.
- Dashboard and Analytics display live workspace counts for campaign states, AI replies, handoffs, leads, and wallet balance.

## AI provider

The demo defaults to `LLM_PROVIDER=mock`. To use Gemini, set `LLM_PROVIDER=gemini`, provide `LLM_API_KEY`, and optionally set `LLM_MODEL` (default: `gemini-2.5-flash`). The API server calls Gemini's `generateContent` endpoint; the browser never receives the key. If Gemini returns a quota, key, or timeout error, the app safely falls back to the mock reply.

## Expose the Meta webhook with ngrok

1. Start the stack: `docker compose up --build`.
2. In another terminal, run `ngrok http 4000`.
3. Copy the HTTPS forwarding address printed by ngrok, for example `https://example.ngrok-free.app`.
4. In Meta App Dashboard → WhatsApp → Configuration, set the callback URL to:
   `https://example.ngrok-free.app/api/v1/whatsapp/webhook`
5. Enter the same `META_WEBHOOK_VERIFY_TOKEN` from `.env`, then verify and save. Subscribe to WhatsApp message events.

Every POST is validated against `X-Hub-Signature-256` using `META_APP_SECRET`, then acknowledged quickly and processed via Redis/BullMQ.

## Verify a test number and receive messages

1. Set `WHATSAPP_MODE=live` in `.env` and configure `META_APP_SECRET` and `META_WEBHOOK_VERIFY_TOKEN`. Restart the stack with `docker compose up --build` so migrations and settings are applied.
2. As a workspace owner, open **Settings** and enter the phone number ID, WhatsApp Business Account ID and access token from Meta. Anra checks the phone number ID and token with the Graph API before saving; the WABA ID is recorded but is not independently verified. Any number already assigned to another workspace is rejected.
3. Follow the webhook setup above, subscribe to message events, and send a test message to the connected number. Open **Inbox** to see incoming messages for the signed-in workspace; it refreshes every five seconds. Non-text messages appear as placeholders.
4. In `WHATSAPP_MODE=mock`, account details are saved without contacting Meta and Settings labels them as demo-only. AI and keyword-flow outbound messages in the inbox are records, not real WhatsApp deliveries.
