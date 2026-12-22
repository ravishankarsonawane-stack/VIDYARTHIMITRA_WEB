# Migration dry-run guide

## Purpose
This tool previews conversion from the legacy web app or Plan B data shape into the shared fee-ledger event shape. It is read-only: it does not access browser storage, Firebase, the deployed site, or either app's live data.

## Run locally with Node.js 20+
From the repository root:

```sh
node --test tests/*.test.js
```

## Legacy web input
Pass a parsed exported database object to `previewWeb(db, options)`.
Expected top-level fields:
- `meta.academicYear` (for example `2026-27`)
- `students[]`: `id`, `name`, `monthlyFee`, `oldBalance`
- `payments[]`: `id`, optional `transactionId`, `studentId`, `type`, `month`, `date`, `amount`, `mode`, `receipt`

Because legacy web payment rows store a month name but not an academic-year key, supply a reviewed mapping for each monthly row:
```js
previewWeb(db, {
  monthYearByPaymentId: {
    paymentRowId: { academicYear: '2026-27' }
  }
});
```
Do not infer the year from the receipt date. The legacy web `oldBalance` field is a remaining balance, so the opening old balance is intentionally unresolved. Custom/carry-forward rows remain unapplied for manual review.

## Plan B input
Pass a parsed Plan B export to `previewPlanB(db, { academicYear: '2026-27' })`.
The preview reads `students[].old` as the Plan B opening old balance and translates `payments[].alloc[].ym` calendar keys (such as `2026-08`) into academic year/month allocations. `oldalloc[]` remains separate. Any `advance` amount is flagged and is not silently assigned to a month.

## Stop gates before any real migration
1. Use a copy of an export; never point the preview at production storage.
2. Review every issue and every unapplied amount.
3. Reconcile total payment amounts against allocations and receipts.
4. Resolve legacy web opening old balances from a trusted historical source; do not derive them from current remaining balances.
5. Confirm each legacy web month-to-academic-year mapping from records.
6. Keep the source export unchanged and retain a backup.
7. Do not connect Firebase, change security rules, deploy, or replace the live APK as part of this preview.

The preview is not a migration or a parent-portal integration. Those require separate authorization, server-side access controls, and a reviewed data reconciliation.
