# Shared Ledger Migration Audit (Test Branch Only)

Date: 2026-12-22
Branch: safe-shared-ledger-dev-2026-12-22

## Scope and safety

- This document is an audit/planning artifact only.
- No production data, Firebase rules, Firebase configuration, or deployed app was changed.
- Do not connect the live Web App or Plan B APK to the new Firebase project until authentication, authorization, migration, and restore tests pass.
- Keep the existing Cloud Backup project and JSON export/restore path intact during development.
- Never commit student records, phone numbers, payment receipts, API secrets, service-account keys, or real backup files.

## Findings from the current source

### Legacy Web App: `VIDYARTHIMITRA_WEB/index.html`

- The app stores its working ledger in browser storage under `auto_seva_fee_v3`.
- Its data shape includes `students`, `payments`, `settings`, and `meta`.
- It has a separate Firebase Cloud Backup integration pointing to the existing project `vidyarthimitra-cloud-backup`.
- The student edit flow calls `reallocateStudentPayments` when monthly fee or joining date changes. This is a destructive/reallocation-sensitive path and requires regression tests before any shared-ledger migration.
- The existing Firebase backup flow must not be silently redirected to the new test project.

### Plan B: `Vidyarthimitra-Auto/index.html`

- The app stores its independent local data under `vm_planb_independent_fee_v2`.
- Its current model uses different field names and shapes (for example student `join/fee/old` and payment `sid/amt` with allocation data).
- The Plan B README explicitly describes it as independent and not ready for live fee records until device testing is complete.

## Main compatibility risks

1. The two apps do not currently share a canonical student/payment schema.
2. Monthly-fee edits and joining-date edits can alter month allocation; historical receipts must remain immutable and auditable.
3. Old balance must remain separate from current academic-year monthly fees.
4. A payment record must preserve actual received amount, date, mode, receipt identifier, and the months/old-balance portions it covers.
5. Parent portal access must be authenticated and restricted server-side to the verified parent/student relationship; hiding other records in the UI is not security.
6. Firestore currently has deny-all rules. Keep them that way until a tested authentication and authorization design is ready.

## Proposed canonical ledger (design only; not deployed)

- `students/{studentId}`: identity/display fields, joining date, active state, current monthly fee, and current previous-year opening balance metadata.
- `payments/{paymentId}`: immutable payment event with student ID, actual amount, received date, payment mode, receipt number, source, and creation metadata.
- `allocations/{allocationId}`: payment-to-obligation allocation (academic year, month or old-balance bucket, amount). A payment may have multiple allocations.
- `auditEvents/{eventId}`: append-only record of corrections, reversals, fee changes, and allocation changes, including actor and reason.
- `parentAccess/{accessId}`: verified parent-to-student relationship and status; no client-chosen student ID may grant access.

Do not store derived totals as the source of truth. Compute balances from opening obligations, immutable payment events, and their allocations. If cached totals are later added, they must be rebuildable.

## Required regression tests before migration

1. A student with a monthly fee of 900 has an August payment of 2,400. Changing the current fee to 800 must not rewrite the original payment event or receipt.
2. A payment split across old balance and monthly fees must retain the exact split and actual received amount.
3. Multiple payments in one month must sum their actual received amounts (not the configured monthly fee).
4. Partial payments, extra payments, manual month selection, and joining-month proration/allocation must reconcile.
5. Editing or reversing a payment must create an audit event and preserve the original event.
6. A parent account can read only the linked student's records; unauthenticated and cross-student reads are denied.
7. JSON export/import round-trip must preserve student IDs, payment IDs, receipt numbers, dates, modes, allocations, and totals.
8. Offline local use and existing backup/restore must continue to work during the transition.

## Next implementation sequence

1. Add pure, app-independent ledger calculation functions and fixture-based tests.
2. Build import/export adapters for both existing schemas without changing either app's live storage.
3. Compare both apps' calculated totals against the same anonymized fixtures.
4. Only after parity passes, prototype authenticated Firestore access in this test branch/project.
5. Deploy nothing to the live site and do not merge to `main` without explicit user approval and a verified backup.
