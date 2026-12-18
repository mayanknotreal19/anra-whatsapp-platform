# Architecture

- **Web:** Next.js/React presents the landing page, authentication and workspace views. The server-side API proxy provides a same-origin production path.
- **API:** Fastify authenticates requests with short-lived JWTs and refresh cookies. Zod validates configured inputs. Prisma accesses PostgreSQL; BullMQ workers use Redis.
- **Data:** Workspace, membership, contact, conversation, message, account, campaign, lead, knowledge, wallet and webhook records are stored in PostgreSQL. Workspace IDs scope authenticated operations. A phone number ID belongs to one workspace; encrypted Meta tokens are stored per account. Review every new query for workspace isolation.
- **Inbound:** Meta signs webhooks; the API validates the raw-body HMAC and routes phone-number IDs to workspaces. An event key and provider message ID help deduplicate processing. Redis queues work for the webhook worker.
- **AI:** An inbound message can select workspace knowledge, call a configured provider and store a suggested reply. Proposed write tools require confirmation. AI and keyword responses are not delivered automatically.
- **Outbound:** A guarded inbox reply checks workspace, consent, recent inbound activity and the disabled-by-default live-send switch. Delivery callbacks update message state. Campaigns are mock only; live campaigns and handoff WhatsApp delivery are not implemented.
- **Security:** Tokens use authenticated encryption at rest; secrets come from environment variables. The API has auth, role checks, rate limits, CSP and CORS restrictions. These controls and real Meta permissions require continued review and real-account testing.
