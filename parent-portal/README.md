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

## Verified repository findings
- Web App repo: `ravishankarsonawane-stack/VIDYARTHIMITRA_WEB`. Its working database is browser localStorage (key: `auto_seva_fee_v3`). Its Firebase integration is described as Cloud Backup and initializes project `vidyarthimitra-cloud-backup`; it is not yet established as a parent-facing shared data API. Local payment create/edit/delete operations trigger the existing backup sync when cloud backup is ready.
- Android Plan B repo: `ravishankarsonawane-stack/Vidyarthimitra-Auto`, default branch `main`, root app file `index.html`. Its data key is `vm_planb_independent_fee_v2`; the app initializes student/payment arrays from localStorage and its save routine writes locally then redraws the UI. No Firebase/shared-cloud client or sync implementation was found in the inspected app source.
- Plan B README and UI explicitly describe independent local storage and JSON backup/restore. Its current Android workflow builds APK from the root `index.html`; the inspected workflow does not add a shared database integration.
- Therefore, current Web App and APK are not using one shared authoritative database. The existing Web App Cloud Backup cannot safely be assumed to provide conflict-safe two-way synchronization or per-student parent access.

## Implementation sequence
1. Design and verify a shared, authenticated data path for admin writes and per-student parent reads, including revocation and Firestore Security Rules.
2. Decide and test how both apps will publish payment create/edit/delete events without one device overwriting another device's newer data. Include stable payment IDs, idempotency, offline retry, fee/student edits, and confirmed UPI status.
3. Add parent portal as a separate deployment/branch; keep it read-only.
4. Connect admin payment create/edit/delete events from both Web and APK to the shared source; include cash and all payment modes.
5. Test student isolation, balance calculations, payment edits/deletes, offline/retry behavior, and confirmed UPI state using test records only.
6. Only after review and explicit approval, merge/deploy and enable real parent links.

## Current status
Foundation branch and implementation plan only. No production code, live data, Firebase rules, or deployed portal have been changed. The next implementation decision depends on verifying the available Firebase project/plan and selecting a secure backend path; do not assume Cloud Functions are available on the current billing tier.
