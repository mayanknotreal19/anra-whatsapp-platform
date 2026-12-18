# Anra WhatsApp Platform

Anra is a workspace for small businesses to organise WhatsApp contacts, campaigns, conversations, leads and AI-assisted replies. Each workspace keeps its own records.

The site supports accounts, contacts, simulated campaigns, a demo AI agent, leads, analytics, inbox and WhatsApp connection settings. Manual and guided Meta connection and individually confirmed inbox replies have code and mocked tests, but have not been verified with a real Meta account. Demo mode does not send WhatsApp messages. Live campaigns, automatic AI delivery, WhatsApp handoff notifications, payment processing and template submission/approval are not implemented. Wallet balances and campaign delivery in demo mode are simulated.

```mermaid
flowchart LR
  Browser --> Web[Next.js web]
  Web --> API[Fastify API and workers]
  API --> DB[(PostgreSQL)]
  API --> Queue[(Redis queues)]
  API -. optional live setup .-> Meta[Meta Cloud API]
  API -. optional provider .-> AI[AI provider]
```

## Run locally in five steps

Requirements: Git, Node.js 22 or later, and Docker Desktop with Compose. Start Docker Desktop first. These steps create a local-only demo; never use production credentials.

1. Clone the review repository or extract the review ZIP, then open a terminal in its root folder.
2. Run `node scripts/setup-local.mjs`. This creates `.env` with unique local secrets and a demo password. It will not overwrite an existing `.env`.
   If the default ports are occupied, edit `.env` privately before step 3: set `POSTGRES_PORT=55432`, `REDIS_PORT=56379`, `API_PORT=4100`, `WEB_PORT=3100`, and `NEXT_PUBLIC_API_BASE_URL=http://localhost:4100/api/v1`. Then use `http://localhost:3100` in step 4.
3. Run `docker compose up --build`. The first build can take several minutes; leave the terminal running.
4. Open `http://localhost:3000`. Open `.env` privately and use `DEMO_EMAIL` and `DEMO_PASSWORD` to sign in; never share that file.
5. Open **Settings** for the simulated WhatsApp connection and explore Contacts, Campaigns, Chatbot and Inbox. Stop the app with Ctrl+C. To start it again, run `docker compose up`.

The API health endpoint is `http://localhost:4000/health`. To stop background services, use `docker compose down`; database data remains in the Docker volume. See [LIVE_SETUP.md](LIVE_SETUP.md) before attempting a real connection.

## Project map

| Folder | Contents |
| --- | --- |
| `apps/web` | Website and signed-in workspace, built with Next.js and React. |
| `apps/api` | Fastify API, authentication, Prisma models, webhook and workers. |
| `packages/shared` | Shared TypeScript definitions. |
| `scripts` | Local setup and security review helpers. |
| `apps/api/test` | Vitest tests, using mocks and a local-only test configuration. |

TypeScript is used throughout for shared types. PostgreSQL stores workspaces and messages, and Redis supports background queues. The AI provider defaults to a mock; real providers require separately configured credentials. See [ARCHITECTURE.md](ARCHITECTURE.md), [STATUS.md](STATUS.md), and [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).

For development checks after `npm install`, run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`. Never run tests against a production database. Never commit `.env` or provider credentials. For security reporting, see [SECURITY.md](SECURITY.md).
