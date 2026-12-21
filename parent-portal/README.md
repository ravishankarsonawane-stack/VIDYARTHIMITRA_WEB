# Parent Fee Portal — Read-only foundation

## Product contract
- Parent access is read-only. No fee/payment/student edits, creates, or deletes.
- A parent link resolves to exactly one student; never expose the full student list.
- Show current fees, previous-year/old balance separately, paid totals, outstanding balance, and payment history/receipts.
- Every admin-recorded payment method (Cash, UPI/QR, bank transfer, other) must appear from the same source of truth. Admin edits/deletes must be reflected.
- UPI is shown as paid only after confirmation, not merely after initiation.
- OTP is deferred for the first release, but the design must allow OTP later. Use high-entropy, revocable access tokens; do not use sequential student IDs as public credentials.

## Safety constraints
- Do not change the production Web App or APK until the shared-data design is tested.
- Do not expose Firebase admin/service-account credentials in browser code.
- Do not publish student/payment records in a public GitHub Pages JSON file.
- Preserve all existing records and fee-calculation logic. No import, reset, or migration against live data without a verified backup and explicit approval.

## Findings to validate before implementation
- The Web App currently reads/writes its working database in browser localStorage (key: auto_seva_fee_v3).
- Its Firebase integration is currently described in the UI as Cloud Backup and initializes project vidyarthimitra-cloud-backup; it is not yet established as a parent-facing shared data API.
- Payment writes, edits, and removals are performed locally and trigger the existing backup sync when cloud backup is ready.
- Confirm whether the Android Plan B app uses the same cloud project/schema and whether both clients can safely publish authoritative updates.

## Implementation sequence
1. Inspect Android Plan B data model and cloud-sync implementation; document exact compatibility.
2. Design a shared, authenticated data path for admin writes and per-student parent reads, including revocation and Firestore Security Rules.
3. Add parent portal as a separate deployment/branch; keep it read-only.
4. Connect admin payment create/edit/delete events from both Web and APK to the shared source; include cash and all payment modes.
5. Test student isolation, balance calculations, payment edits/deletes, offline/retry behavior, and confirmed UPI state using test records only.
6. Only after review and explicit approval, merge/deploy and enable real parent links.

## Current status
Foundation branch and implementation plan only. No production code, live data, Firebase rules, or deployed portal have been changed.
