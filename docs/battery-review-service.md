# Battery Sense review service

This is a draft service for authenticated intake and independent clearance. It runs separately from the device-local dashboard. Existing browser inventory is not automatically transferred. No production deployment is configured by this change.

## Requirements

- Node.js 24 with built-in SQLite support.
- A trusted Supabase Auth project with email confirmation and TOTP MFA enabled.
- One service instance with a persistent, private local disk volume. Do not use an ephemeral container filesystem or a shared network filesystem for SQLite.
- An HTTPS reverse proxy for the public origin. Restrict access to the volume and operator shell.

Set these environment variables through the hosting secret configuration.

| Variable | Value |
| --- | --- |
| `BATTERY_REVIEW_DB` | Absolute path to a database on the persistent volume |
| `BATTERY_REVIEW_ORIGIN` | Exact public HTTPS origin, such as `https://review.example.org` |
| `SUPABASE_URL` | Trusted Supabase project HTTPS URL |
| `SUPABASE_ANON_KEY` | Project public anon key |
| `PORT` | Optional listening port, defaults to 8080 |

Run `node battery_review/server.cjs` from the repository root. Terminate TLS at the proxy and forward to the service over a private connection. Configure proxy rate limits and request timeouts. The application limits login attempts by socket address, which may be the proxy address. Configure the proxy accordingly.

## Qualified reviewers

A trusted operator must independently verify a person's qualifications and identity before granting access. A grant does not itself establish competence. Obtain the owner and reviewer Supabase account UUIDs through authorized administration. The reviewer must enroll a verified TOTP factor in the configured Auth project. The console supports verification of an enrolled factor.

With the same database path configured, an operator can run the following command, replacing every placeholder.

```sh
node battery_review/grant.cjs OWNER_UUID REVIEWER_UUID "Qualification record reference" Review,Emergency 2027-12-31T23:59:59.000Z grant
```

Use only the scopes justified by the verified qualification. The scopes are `Review` and `Emergency`. Use `revoke` as the final argument to revoke a grant. Expiry must be a valid canonical UTC timestamp. The command records an operator event. Keep an independent administrative record identifying the operator, qualification evidence and authorization decision.

Owners can edit their own intake. An ordinary edit cannot remove a hold. A separate authorized reviewer with MFA must record the reason and evidence against the current revision. Active hazardous conditions must be resolved before clearance can be recorded. Emergency situations require appropriate emergency response and qualified personnel.

## Audit and recovery

Intake, grants and clearances are recorded transactionally. The audit is append-only through application database triggers and hash chained. Startup verifies the chain and current state against its recorded events. A database administrator could rewrite the database and chain, so independently retain and verify audit head checkpoints and protected backups. Restrict administrative access. Use SQLite's supported backup mechanism or an application-consistent snapshot that accounts for the WAL. Test restoration and audit verification on a separate volume.

## Validation before release

- Run `node --test tests/test_battery_sense*.cjs` using Node 24.
- Optionally run `CHROMIUM=/path/to/chromium node battery_review/browser_smoke.cjs` with a locally installed Chromium executable. This uses synthetic identities and a temporary database.
- In a staging Auth project, verify real sign-in, confirmed email, enrolled TOTP, independent qualification grants, expiry and revocation. Verify that a normal session cannot clear a hold and that an MFA session without a grant cannot clear one.
- On native iPad Safari, test portrait and landscape, sign-in, MFA, intake, edits, reload, hold persistence and reviewer clearance using synthetic lots. Record the device, OS, commit and results.
- Verify persistent volume behavior, restart, backup restoration, and protected audit checkpoints.
- Decide and test a safe migration or integration path for device-local dashboard data. Pricing remains in the existing preview and is not connected to this service.

Keep release on hold until these checks and independent review are complete.
