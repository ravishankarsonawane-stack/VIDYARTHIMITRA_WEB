# Shared Fee Ledger — implementation plan

## Goal
Make the Web App, Android Plan B APK, and read-only Parent Fee Portal use one authoritative fee/payment ledger. A payment entered once in either admin app must appear in the other admin app and the correct parent's portal.

## Current boundary
This is a design document on the isolated `parent-portal-readonly-foundation` branch. It does not change the production Web App, APK, Firebase rules, live records, or deployment. The current apps still use separate localStorage databases; this plan does not claim synchronization is active.

## Proposed data model
Use stable IDs and per-record writes rather than uploading/replacing a whole local snapshot:
- `students/{studentId}`: student identity and fee configuration.
- `payments/{paymentId}`: studentId, amount, actual payment date, method, receipt number, status, createdAt, updatedAt, and source app.
- `feeAdjustments/{adjustmentId}`: auditable fee or old-balance corrections where required.
- `parentAccess/{tokenHash}`: studentId, active/revoked state, createdAt, expiresAt/rotatedAt. Store only a hash of the opaque parent token, never the raw token.
- Keep current-year dues and previous-year/old balance separately in calculations and display. Payment allocation must preserve the existing fee-cycle rules.

## Write and sync rules
1. Web and APK write individual records to the same authoritative backend.
2. Generate payment IDs once; retries reuse the same ID (idempotency) to prevent duplicate entries.
3. Record Cash, UPI, bank transfer, and other methods in the same ledger.
4. UPI lifecycle: `pending` until a trusted provider confirmation/reconciliation verifies it; only then `confirmed`. A QR scan, UPI app launch, screenshot, or parent declaration is not confirmation.
5. Edit/delete operations must be auditable and reflected in all clients. Prefer a reversible void/correction record over silently erasing financial history.
6. Offline writes must queue locally and retry safely; show pending sync state rather than claiming success before the backend accepts the write.
7. Do not use full-snapshot overwrite sync; it can lose another device's newer records.

## Parent read access
- Parent portal is strictly read-only.
- A cryptographically random, high-entropy token maps to exactly one student. The server hashes and validates it, checks revocation/expiry, and returns only that student's allowed summary and payment records.
- Never accept a browser-supplied studentId as authorization.
- No public JSON exports, student list, sequential-ID access, or admin credentials in browser code.
- Use HTTPS, no-store responses, rate limiting, token rotation/revocation, and least-privilege authorization. OTP can be added later.

## Payment provider
The existing UPI ID/QR can initiate a payment, but cannot independently prove that money arrived. Keep UPI payments pending until a supported BharatPe API/webhook or a reliable verified reconciliation process is confirmed. Never put provider secrets in JavaScript, the APK, or GitHub.

## Backend decision gates
Before implementation, verify:
- Which Firebase project is authoritative and who controls it (`vidyarthimitra-cloud-backup` is configured in the Web App; ownership and intended use must be confirmed).
- Whether the project can support the required trusted server-side token resolution/webhook endpoint under its current billing plan. Do not assume Cloud Functions are available on Spark.
- Whether the existing Web App data and Plan B data have been backed up and reconciled. Do not automatically merge two local datasets.
- Whether BharatPe merchant API/webhook access is available. No API key or secret should be pasted into chat.

If the current Firebase plan cannot safely host the trusted server component, choose a suitable secure backend/hosting option before coding. Do not weaken authorization to fit a static GitHub Pages site.

## Safe implementation order
1. Confirm backend ownership, plan, and provider capabilities.
2. Build backend rules/API and automated tests in a non-production environment with synthetic test records.
3. Add Web App writes/reads behind a feature flag; test idempotency, offline retry, edits, voids, and fee calculations.
4. Add Android APK integration to the same backend; test cross-device consistency.
5. Connect parent portal reads and receipt access; test that token A cannot access student B.
6. Reconcile a verified backup of real data and obtain explicit approval before any migration or production cutover.
7. Deploy only after security, balance, and regression tests pass.

## Acceptance tests
- One Cash payment entered in Web appears in APK and only the correct parent's portal.
- One payment entered in APK appears in Web and portal without duplicate records.
- UPI remains pending until trusted confirmation, then becomes confirmed exactly once.
- Payment correction/void is reflected everywhere and preserves an audit trail.
- A revoked token stops working; one student's token never returns another student's data.
- Offline retry does not duplicate payments.
- Current-year and old-balance totals match the existing approved fee logic.
