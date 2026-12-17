# Security checklist

This is a release review, not a certification. No production database or Railway settings were accessed for these checks.

| # | Control | Status | Evidence and remaining work |
|---|---|---|---|
| 1 | SQL injection | PASS | The only `$queryRaw` is a tagged, parameterized query in `apps/api/src/marketing/routes.ts`. |
| 2 | XSS and CSP | NEEDS HUMAN | React escapes rendered text; `apps/web/next.config.mjs` adds CSP and security headers. CSP still permits inline scripts and styles, and all rendering paths require a complete review. |
| 3 | CSRF | FIXED | `apps/api/src/auth/routes.ts` checks exact origins and sets SameSite=Lax; `apps/web/next.config.mjs` proxies browser requests. `auth-cookie.test.ts` covers rejection. Verify the proxy against actual deployment domains before release. |
| 4 | Server-side requests | FIXED | `ai/provider.ts` and `whatsapp/routes.ts` use fixed provider hosts and reject redirects. |
| 5 | CORS | FIXED | `config.ts` validates exact `CORS_ORIGINS`, and `app.ts` uses the allow-list with credentials. `cors.test.ts`. |
| 6 | Remote code execution | NEEDS HUMAN | Source review found no application eval or shell construction from user input. The CSV parser still needs a complete malformed-input review. |
| 7 | Prompt injection | NEEDS HUMAN | Provider knowledge is labelled untrusted; tools are allow-listed and strictly validated. Hostile-input regression: `security-regression.test.ts`. This does not guarantee model resistance. |
| 8 | Session hijacking | NEEDS HUMAN | HTTP-only, secure-in-production, Lax cookies, rotation, reuse revocation and logout revocation are implemented in `auth/routes.ts`. Password change and its revocation path are not implemented, and roles can remain in an access token until expiry. |
| 9 | Exposed keys | NEEDS HUMAN | A redacted Gitleaks history scan flagged a placeholder-like `TOKEN_ENCRYPTION_KEY` in `.env.example`. The working-tree scan also flagged the ignored local `.env`; it must never be committed. A previously committed demo seed contained default credentials; disable or reset any account created from that seed. Production seeding and defaults are now blocked in `prisma/seed.ts`. Review all `NEXT_PUBLIC_*` values. |
| 10 | Unauthenticated routes | NEEDS HUMAN | `npm run security:routes` inventories routes and `security-regression.test.ts` checks it. Refresh and logout are public cookie endpoints protected by origin checks; Meta GET verifies its token, Meta POST verifies HMAC. Static analysis is not a complete runtime proof. |
| 11 | Mass assignment | NEEDS HUMAN | Signup, login, WhatsApp account, agent, knowledge, contact and campaign schemas reject extra fields. Other request schemas still need strict validation. |
| 12 | Webhooks | FIXED | Raw-body HMAC uses constant-time comparison, event/message deduplication and validation of message and status timestamps. `whatsapp-routes.test.ts` covers malformed and stale deliveries. |
| 13 | Storage | NEEDS HUMAN | Application records are stored in PostgreSQL and queues in Redis; no public upload implementation was found in API source. Railway buckets and external infrastructure were not inspected. |
| 14 | Input validation | NEEDS HUMAN | Zod and E.164 checks exist, but some route parameters and queries do not yet have strict schemas. |
| 15 | CSV | FIXED | The importer accepts a bounded JSON text field rather than file uploads. `marketing/csv.ts` parses CSV, rejects malformed input and more than 5,000 rows, and neutralises spreadsheet formulas on import and export. `csv-security.test.ts` covers these cases. |
| 16 | AI permissions | NEEDS HUMAN | Proposed write actions require owner/admin approval through workspace-scoped endpoints and the Chatbot page. `ai-action-approval.test.ts`. A per-user AI rate limit and reliable spend cap still need implementation. Apply the new migration before using approval actions. |
| 17 | RBAC | NEEDS HUMAN | Alert settings now require OWNER and AI approvals require OWNER/ADMIN. Other route permissions and current membership verification require a complete review. |
| 18 | Authentication bypass | NEEDS HUMAN | JWT pins algorithm, issuer and audience; signup requires 12 characters; Argon2 and auth throttling are used. Production seed defaults were removed. Complete a bypass review and confirm existing seeded accounts are disabled or reset. |

`npm audit fix` and targeted JWT, Vitest, Zod and Next.js major upgrades removed the critical advisories and the PostCSS advisory. The latest completed audit still reported four high advisories in Prisma tooling; these require further dependency upgrades and compatibility testing. Logging was reduced to avoid request query strings and error details. The redacted Gitleaks scans were run in a local container; the host CLI must be installed before `npm run security:scan` can run directly.
