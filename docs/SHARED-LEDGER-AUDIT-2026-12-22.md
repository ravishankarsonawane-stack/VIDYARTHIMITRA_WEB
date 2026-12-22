# VidyarthiMitra Shared Ledger — Read-only Audit (2026-12-22)

## Scope and safety
- This document is on branch `safe-shared-ledger-dev-2026-12-22` only.
- No production branch, deployed Web App, APK release, Firebase data, or Firestore Security Rules were changed.
- No real student or payment records were read from Firebase or copied into this project.
- The Firebase project `vidyarthimitra-9258f` has a registered test web app and a Firestore database in `asia-south1`. Firestore currently denies all client reads/writes; keep that deny-all rule until server-side authorization and tested rules exist.
- Existing Firebase snapshot backup project `vidyarthimitra-cloud-backup` is separate and must not be repurposed or have its collections/rules changed.

## Confirmed code findings

### Web App
- Local data key: `auto_seva_fee_v3`.
- Existing cloud integration points to the separate project `vidyarthimitra-cloud-backup` and stores user-scoped snapshot/chunk documents after Google sign-in. It is a backup/merge mechanism, not a shared transactional ledger.
- Student fee edit in `saveStudent()` invokes `reallocateStudentPayments(st)` when monthly fee or joining date changes.
- The reallocator rewrites payment allocation rows and may create/remove generated rows. This needs dedicated regression tests and an immutable payment-event design before it is trusted for financial history.
- Existing Web App uses `studentId`, `monthlyFee`, `joiningDate`, `oldBalance`, and payment fields such as `date`, `amount`, `type`, `month`, `receipt`, `transactionId`.

### Plan B APK
- Local data key: `vm_planb_independent_fee_v2`.
- No Firebase integration was found in the current `main` index file.
- Student edit in `saveStu()` updates fee fields but does not reallocate existing payment allocations.
- APK stores monthly allocations in `payments[].alloc[]` with `sid`, `ym`, `amt`; old-balance allocations are in `oldalloc[]`.
- Therefore the two apps currently use different schemas and independent local stores; they are not a shared live ledger.

## Proposed canonical ledger (design only; not deployed)
- `students/{studentId}`: stable ID, name, joining date, monthly fee, old balance, active status, schema version.
- `payments/{paymentId}`: immutable payment event with student ID, actual paid date, amount in paise, method, receipt, status, idempotency key, source, created timestamp.
- `payment_allocations/{allocationId}`: derived allocation of a payment to academic month or previous-year balance; linked to payment ID; versioned/recomputable.
- `fee_changes/{changeId}`: old/new fee, effective date, reason, actor, timestamp.
- `audit_events/{eventId}`: append-only audit of create/edit/void/reallocation and sync operations.
- Parent access must be a server-issued opaque token mapped to exactly one student. Do not authorize by a student ID supplied by the browser.
- UPI payments remain pending until verified by an authorized payment-provider callback/reconciliation. QR scan or opening a UPI app is not proof of payment.
- Cash payments entered by the admin should create the same canonical payment event and then appear in the parent read-only view.

## Required implementation sequence
1. Write pure conversion/mapping functions for Web and APK records; do not import production data yet.
2. Add automated tests using synthetic students and payments, including June–May cycle, joining dates, partial payments, excess payments, old-balance payments, repeated payment IDs, and monthly-fee decrease/increase after prior payments.
3. Preserve actual payment amount/date/receipt as immutable facts. Recompute only derived allocations and balances; never silently delete or mutate the original payment event.
4. Implement authenticated server-side writes and per-student parent reads. Firestore client rules stay deny-all until the trusted server path and security tests are ready.
5. Test Web/APK cross-sync against synthetic data and verify exact totals before any production migration.
6. Prepare a separate, explicit, reversible migration and backup plan. Production migration/deployment requires the user's specific approval.

## Backup note
Firestore scheduled backups in the Firebase console require the Blaze pay-as-you-go plan. Do not enable billing. Design a Spark-compatible export/backup approach separately and test restore integrity before claiming daily automatic backup is active.
