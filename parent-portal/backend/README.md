# Shared Ledger Backend Foundation

## Status
This is a backend-neutral implementation blueprint and a SQLite-compatible schema for a future trusted service. It is **not deployed**, is not connected to Firebase/Cloudflare/BharatPe, and contains no real student or payment data. The production Web App and Android APK remain unchanged.

## Why a separate service is required
The Web App currently stores its working data in browser localStorage and has a Cloud Backup snapshot flow. Android Plan B stores its own independent localStorage data. Neither is currently a shared, conflict-safe ledger. A static GitHub Pages page must never be given permission to list student records or verify UPI payments.

## Data model
- `students`: stable internal student IDs and fee configuration.
- `payments`: one row per payment, stored in paise; stable idempotency key prevents retry duplicates. UPI remains `pending` until provider verification.
- `fee_adjustments`: auditable current-fee/old-balance corrections.
- `parent_access`: one opaque token hash mapped to one student; raw token is never stored.
- `audit_events`: immutable-style audit trail for admin/provider/system changes.
- `reminder_logs`: first/second reminder history and amount snapshot.
- `webhook_events`: provider event deduplication.

A void/correction should preserve the original payment history; do not silently delete financial records.

## Proposed API contract
All endpoints are HTTPS. Responses use `Cache-Control: no-store`. No browser-supplied student ID is accepted as authorization.

### Parent
- `GET /v1/parent/me`
  - Header: `Authorization: Bearer <opaque-token>`
  - Server hashes token, checks active/revoked/expiry, resolves exactly one student, then returns only that student's permitted summary and confirmed payment history.
  - Pending UPI transactions may be shown separately as pending, never included in paid totals.
- `POST /v1/parent/payment-intents`
  - Same parent token; accepts amount and payment reference intent only for the token's student.
  - Creates a pending payment intent. It does not mark a payment as paid.

### Admin (authenticated server-side)
- `POST /v1/admin/parent-links`: create/rotate/revoke one student's link.
- `POST /v1/admin/payments`: record Cash/UPI/bank transfer with stable idempotency key.
- `PATCH /v1/admin/payments/{id}`: auditable correction/void; no silent destructive edit.
- `GET /v1/admin/reminder-preview`: count eligible parents and total outstanding amount.
- `POST /v1/admin/reminders`: record confirmed first/second reminder batch; second round must filter to students with a prior first reminder and a still-positive balance.
- Admin routes must require a verified admin identity and role checked by the server. A hidden UI control is not authorization.

### Payment provider
- `POST /v1/webhooks/{provider}`: verify provider signature against a server-side secret, deduplicate provider event ID, match payment reference, and confirm exactly once.
- Do not enable a live webhook or claim automatic UPI confirmation until the merchant account's official API/webhook capability and credentials are verified. Never put secrets in HTML, APK, or GitHub.

## Balance calculation contract
The server must reuse the approved VidyarthiMitra fee-cycle rules (June–May), keep current-year dues and previous-year/old balance separately, and allocate payments deterministically. Do not guess allocation rules or migrate data until the current app's calculation behavior is covered by fixtures and approved test cases.

## Security requirements
- Generate at least 256-bit cryptographically random parent tokens; store only a SHA-256 hash.
- Token expiry, revocation, rotation, rate limiting, and constant-shape unauthorized responses.
- Parent API response contains no student list, internal IDs, phone numbers, or another student's records.
- Admin authentication/authorization is server-side; least privilege for each route.
- Validate request sizes/types, use parameterized SQL, HTTPS, no-store, and audit all writes.
- Webhook signature verification, event deduplication, and idempotent payment confirmation.
- No secrets in client code or repository.

## Safe next steps
1. Confirm which backend account/project is controlled by the app owner and can host trusted server code.
2. Confirm the actual hosting/billing capability before selecting deployment target. The currently known Firebase Spark setup must not be assumed to support Cloud Functions.
3. Obtain an official answer from BharatPe on merchant API/webhook access; do not share API secrets in chat.
4. Build the service in a separate test environment with synthetic data and automated tests.
5. Only after test approval, add feature-flagged adapters to Web and APK, reconcile backups, and request explicit approval before production migration.

## Not done
No backend has been provisioned; no Firebase rules, production app, APK, payment account, live student record, or parent link has been changed.
