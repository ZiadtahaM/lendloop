# LendLoop — Neighborhood Tool-Lending Board

**Borrow what you need. Lend what you don't.**

Built with **Next.js (App Router)**, **Clerk**, **Convex**, **TypeScript**, and **n8n** workflow automation.

## Architecture & Security Decisions
- **Public Data Minimization:** Unauthenticated `listPublicAvailable` returns only `{ _id, name, category }`—zero owner IDs, emails, or addresses.
- **Server-Side RBAC in Convex:** All role checks (`admin` vs `user`) and ownership checks (`ownerClerkId === identity.subject`, `lenderClerkId === identity.subject`) are enforced inside Convex queries/mutations (`convex/tools.ts`, `convex/loans.ts`), not just in React UI.
- **Bidirectional HMAC Webhook Security:** Convex signs outbound webhook payloads (`X-LendLoop-Signature` HMAC-SHA256 using `LENDLOOP_WEBHOOK_SECRET`) and verifies inbound n8n write-backs in `convex/http.ts` with constant-time comparison.
- **Idempotent Overdue Reminders:** `markReminderSent` checks `lastReminderKey === "${loanId}:${today}"` so n8n retries never send duplicate reminders.

## Local Setup
1. Copy `.env.example` to `.env.local` and fill Clerk, Convex, and a 32+ char `LENDLOOP_WEBHOOK_SECRET`.
2. Start n8n: `docker compose up -d` (UI at `http://localhost:5678`), then import `n8n/request-notification.json` and `n8n/overdue-reminders.json`.
3. Run Convex + Next.js: `npm install && npx convex dev` and `npm run dev`.

## Production Changes
- Replace `http://localhost:5678` with an HTTPS n8n endpoint behind TLS, store `LENDLOOP_WEBHOOK_SECRET` in Convex/n8n secret vaults, and add a dead-letter Slack/email alert node to the `Error Trigger` in `n8n/overdue-reminders.json`.
