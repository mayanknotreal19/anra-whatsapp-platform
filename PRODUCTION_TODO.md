# Production hardening backlog

- `TODO(production)`: Replace manual token configuration with Meta Embedded Signup.
- `TODO(production)`: Integrate Razorpay behind the `PaymentProvider` interface.
- `TODO(production)`: Configure managed PostgreSQL/Redis, secret manager, backups, observability, and production CORS domains.
- `TODO(production)`: Add operational alerting, queue monitoring, and rate-limit tuning.
- `TODO(production)`: Complete the Cloud API outbound adapter, template approval checks, delivery/read callback mapping, and production queue monitoring. The demo's mock campaign progression does not send a real WhatsApp message.
- `TODO(production)`: Replace the simple CSV parser with a quoted-field parser, virus-scan file uploads, and import audit logs.
- `TODO(production)`: Add Click-to-WhatsApp campaign-level reconciliation, attribution reporting, and Meta delivery reconciliation. Basic referral/ad-lead persistence is shipped for the demo.
- `TODO(production)`: Build an AI evaluation set and continuous quality/safety checks before enabling real-provider replies.
- `TODO(production)`: Perform adversarial prompt-injection testing and add moderation/abuse monitoring.
- `TODO(production)`: Add document upload, parsing, embeddings, and semantic retrieval beyond pasted workspace knowledge.
- `TODO(production)`: Add multilingual knowledge, prompts, evaluation, and escalation behavior.
- `TODO(production)`: Integrate owner handoff notifications with the production email provider.
