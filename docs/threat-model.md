# LendLoop threat model

Scope: the Next.js app, Convex functions and HTTP actions, the n8n workflows, and the links between them. STRIDE categories. _Control_ means what the code already does. _Residual_ means what's left, with what I'd do next.

## Assets

| Asset                                               | Sensitivity                              |
| --------------------------------------------------- | ---------------------------------------- |
| User email addresses                                | PII. Used only to deliver notifications. |
| Who borrows what, when (loan history)               | Personal behavioural data                |
| Admin role, Trusted Lender flag                     | Privilege / reputation                   |
| HMAC secrets, Clerk secret key, n8n encryption key  | Credentials                              |
| Listing photos (and the location data phones embed) | Can reveal where a lender lives          |

## Trust boundaries

1. Browser ↔ Convex (websocket, Clerk JWT)
2. Convex → n8n webhook (HMAC, Convex → n8n secret)
3. n8n → Convex HTTP actions (HMAC, n8n → Convex secret)
4. n8n → SMTP
5. Operators ↔ Convex CLI / dashboard (deploy key), n8n editor

## Threats and controls

### Spoofing

| Threat                                                               | Control                                                                                         | Residual                                               |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Forged call to the n8n webhook (fake "approved" email)               | HMAC over the raw body + method + path + timestamp. Constant-time compare. 401 without details. | n8n editor must not be public in prod (see README §11) |
| Forged write-back to Convex (fake "reminder sent", failure-log spam) | Separate secret for this direction; same scheme; 413 on bodies > 16 KB                          | —                                                      |
| Replay of a captured signed request                                  | 5-min window, plus idempotent handlers keyed on event / reminder / execution ids                | —                                                      |
| Impersonating another user                                           | Convex verifies Clerk JWT signature, issuer, audience, expiry                                   | —                                                      |

### Tampering

| Threat                                                      | Control                                                                                                                                                                |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Editing someone else's listing or loan via direct API calls | Ownership checked inside every mutation after loading the doc (`lib/policy.ts`); denial-matrix tests                                                                   |
| Borrower clears own overdue status                          | Only the lender/admin can mark returned                                                                                                                                |
| Self-assigned admin / trusted status                        | Role and trust fields are never written from identity claims; admin grant is an internal function                                                                      |
| Concurrent approvals double-booking a tool                  | Convex serializable transactions: overlap check + write are atomic; conflicting pending requests auto-declined                                                         |
| Uploading HTML/SVG/script as a "photo", or a polyglot file  | Type from magic bytes, label must match; file rebuilt from known JPEG/WebP parts, trailing bytes dropped; served with `nosniff`, a sandboxing CSP and same-origin CORP |
| Attaching someone else's photo to your listing              | Only the caller's own unsaved uploads (or the listing's own photos) are accepted; others look missing                                                                  |

### Repudiation

| Threat                                           | Control                                                                    |
| ------------------------------------------------ | -------------------------------------------------------------------------- |
| Admin denies removing a listing / granting trust | Append-only `auditLog` with actor, action, target, reason; shown in Admin  |
| "I never got the email"                          | Per-loan activity log from n8n write-backs (sent / failed / undeliverable) |

### Information disclosure

| Threat                                       | Control                                                                                                                          |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Anonymous scraping of owners                 | Public query projection `{name, category}` enforced by return validator                                                          |
| Enumerating loans by id                      | Non-party access returns `NOT_FOUND`                                                                                             |
| PII in n8n payloads, execution history, logs | Minimal payload; success executions not saved; failures pruned after 7 days; error text redacted; structured logs carry ids only |
| Secrets in git / workflow exports            | `$env` + encrypted n8n credentials; `check:n8n` + Gitleaks in CI; `.env*` ignored                                                |
| Error details leaking internals              | `ConvexError` with stable code + safe message; HTTP endpoints return bare codes                                                  |
| A photo's GPS, camera and owner metadata     | Re-encoded on the device; EXIF/XMP/IPTC stripped again on the server before storing; tested on real files                        |
| Photos seen by the public or after deletion  | Not on the public page; served only while on a listing, from an unguessable key, cacheable for an hour                           |
| Profiles used to track who borrows what      | Totals only, no names, tools or dates; found by tool, not user id; a borrower's record only to that request's lender             |

### Denial of service / abuse

| Threat                                              | Control                                                                                                                      | Residual                                 |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Email-bombing a lender through request/cancel loops | Per-user token-bucket rate limits on requests, decisions, listing writes; cap of 10 open requests                            | Global abuse detection                   |
| Listing spam                                        | Max 50 active listings per user + rate limit; admin moderation                                                               | —                                        |
| n8n outage piling up work                           | Exponential backoff with jitter, bounded attempts, dead letter, sweeper                                                      | Alert on dead letters (production)       |
| Oversized payloads                                  | 16 KB body cap on HTTP actions; length limits on all text                                                                    | —                                        |
| Filling storage with uploads                        | 2 MB and 2048 px caps (checked while streaming), 6 unsaved uploads per user, 40 an hour; unsaved uploads swept after an hour | Moderation of photo content (production) |

### Elevation of privilege

| Threat                                    | Control                                                                                              |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Calling admin functions as a user         | `adminQuery`/`adminMutation` re-check role from the DB every call; tests for every admin function    |
| Stale admin token after revocation        | Role isn't in the JWT, so revocation is immediate (tested)                                           |
| Calling internal functions from a browser | Scheduler and HTTP actions only reference `internal.*`; internal functions aren't exposed to clients |
