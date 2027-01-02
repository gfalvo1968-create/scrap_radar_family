# Battery Sense public guide

A standalone, free, read-only safety reference and US ZIP search handoff. The guide and finder adapt reference content and search mapping from PR #66. It contains no inventory, clearance, pricing, checkout, marketplace or authentication integration. No data is persisted. Search results open an external directory with the selected ZIP and material.

## Run locally

From the repository root with Node 24:

```sh
node --test tests/test_public_battery.cjs
node battery_public/server.cjs
```

Open http://localhost:8080. PORT may be set for another local port. The server is independent of the existing Battery Sense application.

## Review checklist

- [ ] Maya reviews code and verifies the synthetic CI check on the final commit.
- [ ] Jerry or Casey checks the guide on a native iPad, including ZIP 02108, invalid ZIP and unknown chemistry.
- [ ] Reviewer checks current directory links and confirms facilities must verify acceptance, especially damaged and large batteries.
- [ ] Release owner confirms the standalone entry point and hosting configuration before any public deployment.
- [ ] Release owner approves a limited launch only after all checks above pass.

## Hold conditions

Keep the full Battery Sense release on hold. The public guide provides educational guidance and directory links only. It cannot clear a safety hold, verify a recycler's acceptance or quote a price. It does not claim complete facility coverage or validate postal assignments. No production deployment is part of this change.
