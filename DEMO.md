# Five-minute demo script

## Step 1: account and workspace (about 45 seconds)

1. Run `docker compose up --build`.
2. Go to [http://localhost:3000](http://localhost:3000).
3. Choose **Create workspace**, enter an email, password, workspace name, and your name.
4. After signup, show the dashboard: the signed-in user is an `owner` of the new workspace.
5. Sign out and sign in again to demonstrate persistent, secure authentication.

## Contacts, campaigns, and handoff demo (about 2 minutes)

1. Sign in with the demo email and password in your local `.env` file.
2. Open **Contacts**, add an opted-in contact using an E.164 phone number, then show the CSV import format and validation feedback.
3. Open **Campaigns**, create a campaign. Explain that only opted-in contacts are selected and the wallet is checked before sending.
4. Refresh the campaign list to show the mock delivery state. In mock mode the same status model used by real delivery callbacks is populated safely.
5. In **Chatbot**, show the AI agent and keyword flow configuration. A handoff marks the conversation for a human and creates an outbound alert addressed to the configured workspace handoff number.
6. Open **Leads** to show Click-to-WhatsApp referrals captured from verified inbound webhook payloads, then open **Analytics** for the live workspace totals.

## Earlier setup

1. Sign in with the demo email and password in your local `.env` file.
2. Open **Settings** and show the secure Meta connection form. Explain that the access token is encrypted and never returned to the UI.
3. Show the sidebar shell and the clear placeholders for modules being added in later steps.

Mock mode is intentionally used for this demo; no Meta approval or production payment account is needed.

## AI agent demo (about 2 minutes)

1. Open **Knowledge** and paste approved services, FAQs, tone, and any pricing that may be quoted. Save it and show the retrieval chunk count.
2. Open **Chatbot**, enable **AI agent mode**, and save the workspace instructions.
3. In the live demo console, send a customer question. The mock provider produces a knowledge-grounded demo reply and records usage.
4. Open **Analytics** to show the AI reply count and the wallet charge.
5. Explain that setting `LLM_PROVIDER=openai`, `LLM_API_KEY`, and `LLM_MODEL` switches the provider without changing the app code.
