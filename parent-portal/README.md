# Parent Fee Portal — read-only foundation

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

## UI foundation added
- `parent-portal/index.html` is a separate, mobile-friendly, read-only Marathi portal shell.
- It has display areas for student identity, total fees, total paid, current-year balance, previous-year balance, and payment history.
- It accepts an opaque access token in the URL fragment (`#access=...`) and sends it only as a Bearer token to a future API. It does not store the token in localStorage.
- It does not contain student records and does not display sample/fake fee data.
- The API base is intentionally unconfigured. Until a secure backend is implemented, the page displays that the service is not connected. This is a UI foundation only, not a working parent service.

## API contract for the next backend stage
- `GET /v1/parent/me`
- Authorization: `Bearer <opaque, revocable student token>`
- Expected response: `{ student: { name, className? }, summary: { totalFees, paid, currentDue, oldDue }, payments: [{ date, amount, mode, receiptNo? }] }`
- The backend must resolve the token to one student, verify it is active, and return only that student's permitted fields. Never trust a student ID supplied by the browser.
- Production deployment must use HTTPS, no-store responses, token rotation/revocation, rate limiting, and server-side authorization. A static page alone is not a security boundary.

## Implementation sequence
1. Verify Firebase project ownership, billing plan, and supported server-side options; do not assume Cloud Functions are available on Spark.
2. Design and test the shared, authenticated data path for admin writes and per-student parent reads, including revocation and security rules.
3. Connect admin payment create/edit/delete events from both Web and APK without whole-snapshot overwrites. Include stable payment IDs, idempotency, offline retry, fee/student edits, and confirmed UPI status.
4. Connect the portal UI to the verified API and implement receipt access.
5. Test student isolation, balance calculations, payment edits/deletes, offline/retry behavior, and confirmed UPI state using test records only.
6. Only after review and explicit approval, merge/deploy and enable real parent links.

## Current status
- Completed: isolated branch, repository investigation, and read-only portal UI shell.
- Pending: verified backend/API, Firestore rules or equivalent authorization, shared Web/APK sync, receipt access, automated/manual security tests.
- No production code, live data, Firebase rules, or deployed portal have been changed.