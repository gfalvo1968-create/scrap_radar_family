# Scrap Radar Family — developer security milestone

Date: 2026-11-30. Status: authentication and isolated write probe verified; controlled documentation workflow awaiting first runtime test.

## Verified milestones

- PR #37 introduced the owner-gated read-only authentication workflow.
- PR #38 corrected the environment name.
- PR #39 added secret-safe PEM and RSA diagnostics. Authentication run #5 passed PEM, base64, RSA validation, signing, scoped read-only authentication and temporary token revocation. Owner approval was recorded.
- PR #40 introduced the controlled write probe. Run #1 succeeded; draft PR #41 was independently verified as authored by the Maya GitHub App bot, then closed without merging.
- PR #42 introduced the owner-gated documentation proposal workflow. Independent review and regression checks passed before owner-authorized merge. Runtime validation remains pending.

## Change authorization procedure

1. Prepare a proposal on an isolated branch and inspect its exact commit and diff.
2. Obtain owner authorization before dispatching the protected workflow and before approving its environment access.
3. Verify the app-authored draft matches the approved proposal; do not execute proposal contents in the credential-bearing job.
4. Obtain independent review of the actual draft and confirm relevant automated checks pass. New reviewable changes require renewed approval.
5. Obtain explicit owner authorization for the final merge. Never automatically merge or grant bypass exceptions.

## Boundaries

The current proposal workflow permits only one to five new UTF-8 Markdown notes under the designated documentation path, each up to 32 KiB, based directly on current main. It does not authorize application code changes, deletions, workflow edits, or production releases. The existing ChatGPT GitHub connector continues to act under the owner's account; the separate GitHub App identity is exercised through approved Actions workflows. GitHub branch rules require independent approval but do not by themselves require a specific owner review for every merge. Owner authorization remains an explicit operating requirement.

Credentials must never appear in repository files, screenshots, chat, or logs. Keep private keys in protected secret storage, limit backups, rotate on suspected exposure, and revoke temporary tokens after use. Do not treat a successful authentication test as evidence that all security risks have been eliminated.

## Next gate

Validate the first controlled documentation proposal end to end, including exact content, app authorship, token revocation, independent review, and owner-authorized merge. Expand scope only after review and separate approval.
