# Shared Fee Ledger Core (prototype)

This is an isolated, dependency-free calculation module. It is intentionally not wired into either live app yet.

## Run tests

```sh
node --test tests/fee-ledger.test.js
```

## Safety / current limits

- No live Web App or Plan B code is changed.
- No Firebase credentials, rules, or deployment configuration are touched.
- Payment events preserve the actual received amount and explicit allocations.
- Fee changes are effective from a named academic month; previous monthly obligations are not silently rewritten.
- Old balance is accounted separately from monthly fees.
- Parent authentication/authorization, migration adapters, receipt editing/reversal audit events, and Firebase persistence are not implemented in this prototype.
- Existing records need a reviewed migration plan because legacy payments may not carry reliable month/year allocations.
