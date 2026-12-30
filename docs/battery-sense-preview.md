# Battery Sense device-local preview

## Scope

The dashboard records a versioned event journal in browser local storage. Intake edits retain prior safety holds and invalidate previous quotes. Reload replays and validates the journal. A damaged or incompatible journal is left untouched and editing is blocked. A stale tab is rejected on a best-effort comparison. Browser storage is not transactional or tamper resistant.

The CSV export contains the displayed saved inventory, including safety state and entered quote terms. It excludes the synthetic sample. CSV is not a full audit backup or import format. Clearing browser data, private browsing, or changing devices may remove access to the journal. Avoid sensitive data.

## Qualified review

The existing verifier checks a signed disposition against the exact lot snapshot and revision. The preview has no trusted signing keys and cannot clear holds in normal use. Synthetic tests provision an ephemeral key only in the test process. Production requires an authenticated reviewer service, verified qualifications, key management and durable server-side audit storage. A browser journal cannot prove that a history was never deleted or rewritten.

## Pricing

Pricebook identifiers are shown for documented lead-acid, lithium-ion and NiMH chemistry. Unknown chemistry is never mapped to lithium-ion. Rates are entered explicitly as planning or buyer-reported, with source, date, unit and total costs. Buyer-reported terms are self-reported. Negative and zero rates are allowed. Holds prevent quote calculation. No live buyer integration or metal yield estimate is provided.

## Native iPad acceptance

- Open the draft preview in Safari and confirm the dashboard, intake and quote forms fit in portrait and landscape.
- Enter a synthetic documented lot, reload and verify counts, weights and chemistry.
- Flag a synthetic lot as swollen, edit its condition to no issue reported and verify the hold persists after reload.
- Repeat with an emergency flag and verify pricing remains blocked.
- Enter positive, zero and negative rates on an eligible synthetic lot, with units and costs. Verify net values and labels.
- Export CSV and check the saved rows and formula-like text in a spreadsheet.
- Check storage failure and stale-tab behavior where supported.
- Record device, OS, browser, commit, results and screenshots in SCR-7. Qualified clearance remains blocked until a trusted authority is available.

## Draft review service

The separate [review service](battery-review-service.md) adds authenticated intake, independent reviewer authorization, MFA and persistent audit storage. The device-local preview remains separate and cannot clear holds. No automatic inventory migration or production deployment is included.
