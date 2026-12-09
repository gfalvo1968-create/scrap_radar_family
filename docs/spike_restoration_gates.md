# SPIKE restoration gates — December 6, 2026

Target public launch: December 19, subject to acceptance. This is a feature-level supplement to the archived 001–180 recovery ledger and verified source inventory, not a replacement for them. Archive existence, prototype checks, integration tests, staging deployment and real customer acceptance are separate milestones.

| Feature / archive | Evidence | Current integration | Acceptance still required |
| --- | --- | --- | --- |
| One-time correction | Real staging iPad test: one redeemed receipt, one daily allowance; completed button visible | Staging verified | Coordinated production review |
| Individual photo inspection, Test 131 | Archived prototype; PR 49; workflow 47670613666 | Staging deployed at 18b7fea | iPad tap, zoom, pan, correct image, no allowance consumed |
| Material layers, Test 132 | Archive SHA256 127852d3f0dd2ac9bf676578bc3f42de421017329205c1e2908cad7575249783 | PR 49 frontend a75121d; frontend workflow 47685970682 passed | Backend coordinate contract PR 28, explicit test evidence, aligned actual per-photo candidates and no unsupported metal markers |
| Cross-view component selection, Test 131/132 | Recovered prototype | Not verified in integrated app | Distinct component evidence; do not merge identities on geometry alone |
| Harvested component tracking, measured grams, recovery ledger and export, Test 132 | Recovered prototype | Not verified in integrated app | Manual measurements, no inferred yields, duplicate prevention, export and data isolation |
| Recovery profitability, Test 133 | Recovered archive | Not verified in integrated app | Real inputs, labor and cost accounting, provenance of buyer quotes |
| Recovery priorities, Test 134 | Recovered archive | Not verified in integrated app | Explain assumptions and uncertainty |
| Continue/stop checkpoint, Test 136 | Recovered archive | Not verified in integrated app | Measured costs and recovery values; customer decides |
| Learning from actual results, Test 137 | Recovered archive | Not verified in integrated app | Consent, provenance, measured vs estimated separation; no unreviewed model updates |
| Historical knowledge library, Test 138 | Recovered archive | Not verified in integrated app | Verified references, isolation, validation |
| Remaining tests 001–180 | Existing archive recovery ledger and verified source inventory | Requires feature-by-feature comparison | Account for missing archives and unverified features; do not claim complete restoration |

## Non-negotiable release gates
- No weakening physical board identity, single-frame/object gates, quota enforcement, or one-time receipt checks.
- No copying historical board-specific marker coordinates to other photos.
- No material assay, estimated grams, or payout claims from unsupported image evidence.
- Inspection of a loaded photo never submits a new analysis.
- Production remains unchanged until explicitly authorized after coordinated acceptance.
- Record exact commit, test run, deployment and real device evidence for each feature. Archive prototype success alone does not demonstrate live recognition accuracy.

## Live recognition finding — December 7
- iPad screenshots for IMG_6675.jpeg (photo 1) show a large AMD-marked IC and nearby NEC-marked IC, neither visibly covered by the numbered component boxes. Exact part number and processor role are unverified.
- Numbered per-photo blueprints and material selector displayed; Au layer had zero qualifying candidates in the shown views. Do not interpret this as absence of gold.
- Regression gate: verify conspicuous IC package detection and manufacturer/part marking recognition on the actual original image. Distinguish missing detector candidate from filtering/ranking/label recognition failure. Test large packages alongside smaller packages and connectors, using negative examples. No guessed model, package metallurgy, or grade. Preserve per-frame identity guards.
