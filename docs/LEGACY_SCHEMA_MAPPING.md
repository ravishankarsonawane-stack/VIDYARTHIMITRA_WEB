# Legacy schema mapping — verified from source

This document records the source-level field mapping inspected on 2026-12-22. It is a mapping note only; it does not change either app's runtime behavior or any user data.

## Legacy web app: `VIDYARTHIMITRA_WEB`

Storage key: `auto_seva_fee_v3`.

Database shape observed:
- `students[]`
  - `id`, `name`, `joiningDate`, `monthlyFee`, `annualFee`, `contacts[]`, `oldBalance`, `notes`, `active`.
- `payments[]`
  - `id`, `transactionId`, `studentId`, `type`, `month`, `date`, `amount`, `mode`, `receipt`, `note`.
  - `type='monthly'` rows represent month allocations; one real transaction may create several rows sharing `transactionId`.
  - `type='oldBalance'` rows represent payment against previous-year balance.
  - `type='custom'` rows can represent carry-forward/excess; do not silently count these as a regular monthly fee.
- `meta.academicYear` supplies the current academic year (observed default `2026-27`).

Important behavior:
- Saving a student edit calls `reallocateStudentPayments(student)` when `monthlyFee` or `joiningDate` changes. That function can split/rewrite existing monthly/custom payment rows. This is incompatible with an immutable receipt ledger unless replaced behind an explicit migration and regression plan.
- The web app's current `studentBalance` treats `student.oldBalance` as the remaining old balance and subtracts monthly payment rows from a computed annual charge. The old-balance payment path also reduces `student.oldBalance` immediately. Therefore, current `oldBalance` is not a reliable historical opening-balance field by itself.
- Monthly payment rows are allocated against month names in the academic year. The legacy schema does not store an academic-year key on each payment row, so assigning historical rows to an academic year requires a verified rule or explicit user review. Do not infer it from today's date.

## Independent Plan B: `Vidyarthimitra-Auto`

Storage key: `vm_planb_independent_fee_v2`.

Database shape observed:
- `students[]`: `id`, `name`, `join`, `fee`, `old`.
- `payments[]`: `id`, `sid`, `name`, `date`, `amt`, `method`, `alloc[]`, `oldalloc[]`, `advance`, `receipt`, `note`.
- `alloc[]` entries: `{sid, ym, amt}`, where `ym` is a calendar-month key such as `2026-08`.
- `oldalloc[]` entries: `{sid, amt}`.
- The Plan B due calculation uses the student's `old` as opening old balance and subtracts accumulated `oldalloc` entries. It does not use the web app's `oldBalance` semantics.
- Plan B monthly obligations are generated from the student's join date through the payment/report date using the current `fee`; no fee-change history is stored.

## Canonical-ledger mapping rules

1. Preserve each original payment transaction as one immutable payment event. For web payments, group split rows by `transactionId`; for Plan B, one payment object is already a transaction.
2. Preserve the original amount/date/mode/receipt. Never rewrite a receipt because a fee rate changed.
3. Convert web monthly rows to explicit allocations only after their academic-year mapping is verified. Convert Plan B `ym` directly to calendar year + month.
4. Convert web `oldBalance` payment rows and Plan B `oldalloc` to `old_balance` allocations.
5. Preserve Plan B `advance` and web `custom` carry-forward rows as a separate unapplied/advance bucket until their intended month is confirmed. Do not invent a month allocation.
6. The legacy web app's current remaining `oldBalance` must not be treated as opening old balance. Recover opening balance only from a trusted backup/snapshot plus old-balance receipts, or require an explicit reconciliation.
7. Keep the existing cloud backup project/integration unchanged during this work. The new Firebase test project is not connected to either app.

## Migration gates — all required before any live integration

- Obtain a current JSON export from each app and preserve it unchanged as a rollback copy.
- Build anonymized fixtures covering split receipts, old-balance payments, custom/advance amounts, fee changes, joining-date changes, and June–May year boundaries.
- Produce a dry-run report with per-student opening balance, payment total, monthly allocation, advance, and resulting balance; every mismatch must be resolved before migration.
- Verify the parent portal authorization model server-side (OTP is not sufficient by itself; every read/write must be scoped to the authenticated parent/student relationship).
- Keep Firestore deny-all rules until a reviewed server-side security design is deployed.
- No merge to the live branch, production Firebase rule change, live data import, or APK replacement without explicit approval.
