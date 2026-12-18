# Status

## Done

Workspace authentication, contacts, knowledge, simulated campaigns, AI suggestions, lead tracking, analytics, settings, signed webhook parsing and workspace-scoped inbox. Automated tests cover key isolation and mocked Meta responses.

## Partial

Manual and Embedded Signup connection, webhook reception and individually confirmed outbound replies are implemented but not verified with a real Meta account. Handoffs appear in the application; WhatsApp alert delivery is not implemented. Meta lifecycle, business-scoped user identifiers, coexistence, token renewal and billing need further work.

## Not started or unavailable

Live campaigns with approved templates, automatic AI/keyword reply delivery, WhatsApp handoff alerts, real payment processing and template creation/approval through Anra. Demo wallet and delivery numbers are simulations.

## Next steps

Complete Meta access and approvals, connect a manager-owned test account, verify an incoming webhook and obtain explicit approval for one recipient and message before testing a real reply. Decide how to handle historical personal data before any public release. See [LIVE_SETUP.md](LIVE_SETUP.md).
