<p align="center">
  <img src="src/app/icon.svg" width="72" height="72" alt="LendLoop logo: two linked rings on an orange tile">
</p>

<h1 align="center">LendLoop</h1>

<p align="center"><strong>Borrow what you need. Lend what you don't.</strong></p>

<p align="center">
  <a href="https://github.com/sabbirBhuiyan/lendloop/actions/workflows/ci.yml"><img src="https://github.com/sabbirBhuiyan/lendloop/actions/workflows/ci.yml/badge.svg" alt="CI status"></a>
  <img src="https://img.shields.io/badge/Next.js-16-000?logo=nextdotjs" alt="Next.js 16">
  <img src="https://img.shields.io/badge/Convex-reactive%20backend-ee342f" alt="Convex">
  <img src="https://img.shields.io/badge/Clerk-Core%203-6c47ff?logo=clerk&logoColor=white" alt="Clerk Core 3">
  <img src="https://img.shields.io/badge/n8n-3.4%20self--hosted-ea4b71?logo=n8n&logoColor=white" alt="n8n 3.4">
  <img src="https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white" alt="TypeScript strict">
  <img src="https://img.shields.io/badge/tests-224%20passing-2f7d4f" alt="224 tests passing">
</p>

<p align="center">
  <img src="docs/screenshots/landing.webp" width="880" alt="LendLoop landing page: the headline 'Borrow what you need. Lend what you don't.' beside a live list of tools available now, each with its name and category only">
</p>

A neighbourhood tool-lending board. Neighbours list tools, request them for a date range, approve or decline requests, and mark loans returned. n8n handles notifications and daily overdue reminders. Every call between the app and n8n is signed in both directions, and every write-back is idempotent.

**Stack:** Next.js 16 (App Router, Cache Components) · Clerk (Core 3) · Convex · n8n 3.4 (self-hosted, Docker) · TypeScript (strict) · Tailwind CSS 4

### See it work

<p align="center">
  <img src="docs/screenshots/demo.webp" width="880" alt="Live demo: Robin is on the tool board when Sam requests Robin's wheelbarrow from another device. A pop-up appears at once, Robin clicks Review, approves the request on Incoming requests, and a moment later the loan shows 'Sam notified by email', written back by n8n">
</p>

<p align="center"><em>A neighbour asks from another device; the lender sees it instantly, approves, and n8n's email confirmation lands on the loan seconds later. No refresh anywhere.</em></p>

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/board.webp" alt="Tool board: every tool with its lender, Trusted Lender badges, live availability such as 'Out until 8 Dec', and category filters with counts"><br><sub><b>Board.</b> Live availability, category counts, Trusted Lender badges.</sub></td>
    <td width="50%"><img src="docs/screenshots/incoming.webp" alt="Incoming requests: two requests waiting for an answer, each showing the borrower's record such as 'Borrowed 2 times, 1 came back late', their note, and that the lender was emailed"><br><sub><b>Incoming requests.</b> The borrower's record and note, before you decide.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/requests.webp" alt="My requests: an overdue tent with 'Overdue reminder sent to you by email', an approved pressure washer coming up, and a request waiting for an answer"><br><sub><b>My requests.</b> Every loan's story, including n8n's reminders.</sub></td>
    <td><img src="docs/screenshots/admin.webp" alt="Admin console: Needs your attention shows a failed delivery, a failed n8n run, a notification waiting 11 minutes and two overdue loans; below, the dead-lettered event (http_401) with a Retry button and the failed run reported by the error workflow"><br><sub><b>Admin.</b> Failures surface with a fix: here a bad signature (401) and an SMTP outage, staged on purpose.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/email.webp" alt="Notification email sent by n8n: 'Aisha wants to borrow your Mitre saw', with the dates in bold and one 'Review the request' button"><br><sub><b>Email from n8n.</b> Signed payload in, one button out, first names only.</sub></td>
    <td><img src="docs/screenshots/phones.webp" alt="LendLoop on a phone: the landing page and the tool board with a bottom tab bar"><br><sub><b>On a phone.</b> Same app, thumb-sized: bottom tab bar, cards instead of tables.</sub></td>
  </tr>
</table>

**Built by** [Sabbir Rahman Bhuiyan](https://sabbirbhuiyan.com), Full-Stack Software Engineer. [Portfolio](https://sabbirbhuiyan.com), [email](mailto:sabbir0806@gmail.com), [GitHub](https://github.com/sabbirBhuiyan), [LinkedIn](https://linkedin.com/in/sabbirbhuiyan08). More in [§12](#12-author).

|                  |                                                                                                                                                                                                                                           |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Convex functions | Role checks inside every function. Typed `env`. No `Date.now()` in queries. Return validators on every user-facing query.                                                                                                                 |
| Tests            | 224 tests (`convex-test` + Vitest): authorization denial matrix, data minimisation, loan edge cases, outbox retries and dead-lettering, signed endpoints, replay protection, idempotency, log redaction, photo checks, tool-icon matching |
| Photos           | Up to 3 per listing. Resized in the browser, checked and stripped of location data on the server, served only while on a listing, loaded only when someone reaches for them.                                                              |
| Errors and logs  | Stable error codes end to end, route error boundaries worded by code, one JSON log shape (Convex, Next server, browser) with a PII backstop and request ids that trace each n8n call                                                      |
| n8n              | 3 workflows: notification, daily reminders, error handler. Tested end to end against real Convex, n8n and SMTP, including SMTP outages and forged requests.                                                                               |
| Quality gate     | `pnpm verify`: Prettier, ESLint (Next + official `@convex-dev` rules + type-aware `no-floating-promises`), `tsc`, tests, n8n secret/PII guard. CI also runs Gitleaks.                                                                     |

---

## Contents

1. [Quick start](#1-quick-start)
2. [What's implemented](#2-whats-implemented)
3. [Architecture](#3-architecture)
4. [Roles and access control](#4-roles-and-access-control)
5. [n8n integration: security and reliability](#5-n8n-integration-security-and-reliability)
6. [Security and data-minimisation decisions](#6-security-and-data-minimisation-decisions)
7. [Environment variables](#7-environment-variables)
8. [Testing and quality](#8-testing-and-quality)
9. [Project structure](#9-project-structure)
10. [Decisions and trade-offs](#10-decisions-and-trade-offs)
11. [What I'd change for production](#11-what-id-change-for-production)
12. [Author](#12-author)

---

## 1. Quick start

**Prerequisites:** Node 22+, pnpm (`corepack enable` provides it), Docker Desktop (running), openssl, and a free [Clerk](https://clerk.com) account. No Convex account is needed: `npx convex dev` can run a local backend. About 10 minutes end to end.

```bash
git clone https://github.com/sabbirBhuiyan/lendloop.git && cd lendloop
pnpm install

# 1. Clerk: create an app and copy its keys (see "Clerk setup" below).

# 2. Convex: choose "start without an account" for a local backend.
#    It creates .env.local with the Convex URLs, then stops with
#    "CLERK_JWT_ISSUER_DOMAIN ... not set". That's expected: set it, then run again.
npx convex dev
npx convex env set CLERK_JWT_ISSUER_DOMAIN https://<your-app>.clerk.accounts.dev
npx convex dev            # leave running in its own terminal

# 3. Add the two Clerk keys to the .env.local that Convex just created:
#    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
#    CLERK_SECRET_KEY=sk_test_...

# 4. In a second terminal: generate the HMAC secrets and wire them into Convex and n8n
pnpm setup:local

# 5. Start n8n + Mailpit (imports and publishes the workflows automatically)
pnpm automation:up

# 6. Demo data and the web app
pnpm seed
pnpm dev                  # http://localhost:3000
```

| Service                                              | URL                   |
| ---------------------------------------------------- | --------------------- |
| App                                                  | http://localhost:3000 |
| Mailpit inbox (every email lands here)               | http://localhost:8025 |
| n8n editor (create the owner account on first visit) | http://localhost:5678 |

<p align="center"><img src="docs/screenshots/mailpit.webp" width="720" alt="Mailpit inbox holding the emails n8n sent during a demo: new requests, approvals, a declined request and two overdue reminders"></p>

### Clerk setup (about 2 minutes)

1. Create an application in the Clerk dashboard (email sign-in is enough).
2. **Activate the Convex integration:** Dashboard → _Integrations_ → Convex ([direct link](https://dashboard.clerk.com/apps/setup/convex)). Copy the **Frontend API URL**. This is `CLERK_JWT_ISSUER_DOMAIN`.
3. Copy the publishable and secret keys into `.env.local` (see `.env.example`).
4. **Add the profile claims to the session token.** The Convex integration sets `aud: "convex"` but no profile fields, and LendLoop needs the user's verified email (to send notifications) and first name (shown to neighbours). Dashboard → _Configure_ → _Sessions_ → _Customize session token_, keep what is there and add:

   ```json
   {
     "aud": "convex",
     "email": "{{user.primary_email_address}}",
     "given_name": "{{user.first_name}}"
   }
   ```

   Clerk's default sign-up verifies an email address before it becomes primary. If a token ever carries `email_verified: false`, LendLoop ignores that address. Without these claims sign-in still works, but the app shows _"Add a verified email…"_, notifications to that user are recorded as undeliverable, and the user appears as "Neighbour".

### Try the whole flow

1. Sign in, go to **Board**, request a tool from one of the six demo neighbours (Maya, Sam, Priya, Leo, Aisha or Tom). Mailpit receives _"&lt;your first name&gt; wants to borrow your …"_ addressed to that neighbour, and your request shows **"Maya notified by email, just now"** (named for whoever you asked).
2. To act as a lender, list a tool under **My listings**. Sign in as a second user (another browser profile or a private window) and request it. Approve it under **Incoming requests**. No second inbox is needed: in a Clerk development app, any address containing `+clerk_test` (for example `jamie+clerk_test@example.com`) signs up with the code `424242`.
3. Overdue reminders:
   ```bash
   npx convex run seed:demo '{"borrowerEmail":"<your sign-in email>"}'  # makes you borrower of an overdue loan
   pnpm automation:remind-now                                            # runs the daily workflow now
   ```
   You receive a reminder in Mailpit, and **My requests** shows _"Overdue reminder sent"_. Run it again: no second email is sent, because the write-back is idempotent and Convex excludes loans already reminded today.
4. Make yourself admin. This can only be done with deploy access, never from the browser:
   ```bash
   npx convex run users:setRole '{"email":"<your email>","role":"admin"}'
   ```
   The **Admin** tab shows all loans, Trusted Lender grants and revokes (each with an optional reason for the audit log), moderation with a required, audited reason, the audit log, and **automation health**: queued and failed deliveries with a _Retry_ button, and failed n8n runs reported by the error workflow.
5. Chaos test: `docker compose --env-file n8n/.env stop mailpit`, then make a request. n8n retries 3 times, writes back `failed`, and the loan shows _"Couldn't notify Maya"_ on your request (Admin sees _"Couldn't notify lender"_). The error workflow reports the failed run to the Admin page. `docker compose --env-file n8n/.env start mailpit` restores it.

### If something doesn't work

| Symptom                                                | Fix                                                                                                                                                        |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sign-in loops, or "Not authenticated" after signing in | `CLERK_JWT_ISSUER_DOMAIN` doesn't match the Clerk Frontend API URL, or the Convex integration isn't activated in Clerk (Clerk setup, step 2).              |
| Yellow _"Add a verified email…"_ banner                | The session token lacks the `email` / `given_name` claims (Clerk setup, step 4). Sign out and in again after adding them.                                  |
| No email in Mailpit                                    | Is `pnpm automation:up` running (`docker compose --env-file n8n/.env ps`)? The **Automation** section of the Admin page shows queued or failed deliveries. |
| `pnpm setup:local` fails                               | It needs `npx convex dev` to have run once, and `openssl` on the PATH.                                                                                     |
| `pnpm automation:up` complains about `n8n/.env`        | Run `pnpm setup:local` first: it creates that file.                                                                                                        |
| A port is taken (3000, 5678, 8025)                     | Stop whatever uses it, or run the app on another port with `pnpm dev -p 3001` and `APP_URL=http://localhost:3001 pnpm setup:local`.                        |
| Starting over                                          | `docker compose --env-file n8n/.env down -v` (removes n8n's data, which is tied to its key), delete `n8n/.env`, then repeat from step 4.                   |

---

## 2. What's implemented

| Requirement                                                                                                     | Where                                                                                                                 |
| --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Public page: tagline, read-only list of **available** tools (name + category only), "Sign in to lend or borrow" | `src/app/page.tsx`, `convex/tools.ts → listPublic` (Partial Prerender: static shell + server-streamed live list)      |
| List a tool (name, category, condition, description); edit and delete your own                                  | `/listings`, `convex/tools.ts`                                                                                        |
| Request to borrow for a date range                                                                              | Board → _Request_, `convex/loans.ts → request`                                                                        |
| Approve / decline requests on your own tools                                                                    | `/incoming`, `loans.approve` / `loans.decline`                                                                        |
| Mark a loan as returned                                                                                         | `/incoming` (lender), `loans.markReturned`                                                                            |
| All tools with availability, filterable by category                                                             | `/board?category=garden&q=saw` (URL state, shareable)                                                                 |
| My listings / My requests / Incoming requests                                                                   | `/listings`, `/requests`, `/incoming`                                                                                 |
| Admin: remove any listing, view all loans, mark Trusted Lender                                                  | `/admin`, `convex/admin.ts`                                                                                           |
| RBAC enforced in Convex, not only the UI                                                                        | `convex/lib/auth.ts` (role-gated function builders), `convex/lib/policy.ts`                                           |
| n8n request notification (webhook)                                                                              | `n8n/workflows/01-loan-event-notification.json`                                                                       |
| n8n daily overdue reminders + write-back                                                                        | `n8n/workflows/02-overdue-reminders.json`, `convex/http.ts`                                                           |
| HMAC signing and verification **in both directions**                                                            | `convex/lib/signature.ts`, Code nodes                                                                                 |
| Secrets only in env vars / n8n credentials                                                                      | `$env` in Code nodes, SMTP credential rendered at boot, CI guard                                                      |
| Idempotent write-backs                                                                                          | `convex/automation.ts` (`reminderKey`, `eventId`, `executionId`)                                                      |
| Retries + error workflow, no silent failures                                                                    | Convex outbox (backoff + dead letter), n8n node retries, `00-error-handler.json`                                      |
| **Bonus:** automation activity on each loan                                                                     | "Priya notified by email, 2 min ago" or "You were notified by email", worded for whoever looks                        |
| **Bonus:** up to 3 photos per listing (pick, drop or paste), a swipeable gallery and a full-screen view         | `src/features/tools/photo-picker.tsx`, `src/components/photo-gallery.tsx`, `convex/photos.ts` (see [Photos](#photos)) |
| docker-compose for n8n                                                                                          | `docker-compose.yml` (n8n + Mailpit, auto-provisioned)                                                                |

**Small additions.** Approving a request automatically declines overlapping pending requests, and those borrowers are notified. Deleting a listing declines its pending requests. Admins remove listings with an audited reason. Borrowers can withdraw a pending request. My requests groups loans by what needs attention (out with you, with "Due back in 2 days" or "Overdue by 3 days"; coming up; waiting; history), and every loan, on both sides, opens its full story: asked, answered or withdrawn, returned, and each email. A tool's name opens its panel (photos, condition, lender, booked dates, full description) at its own link, `/board?tool=<id>`, which its Share button copies (or hands to the phone's share sheet). The link opens the tool even when a filter or search would hide it, and someone signed out signs in or up first, then lands on it. The link holds only the id: no name or details reach link previews or anyone signed out. A lender's name opens their profile: first name, badge, how often they've lent, how quickly they usually answer, and what they lend now. A lender deciding on a request sees the borrower's record as totals ("Borrowed 5 times, all back on time"). Board search uses Convex search indexes on name and description, so it finds any listing, not only the 200 loaded. Each category filter shows how many tools it holds, from one capped index read per category (they hide while you search, because they count the whole board). Admin's loan filters show counts the same way. When a filter row is wider than the screen it scrolls sideways (swipe, trackpad, or arrow buttons for a mouse), and the chosen filter is always scrolled into view, even from a shared link. Admins can filter loans by status and name, and find neighbours by name or email. If the other person acts while you have the app open (a new request, an approval, a return), a pop-up says so, with a button to the right page. Each tool gets an icon from its name (about 90 ordered, unit-tested rules: "hammer drill" is a drill, "coffee grinder" is coffee, "pressure cooker" is a pot), or its category's icon when the name matches none. Per-user rate limits apply. The admin console opens with **Needs your attention**: failed deliveries, n8n runs that failed this week, a notification queue stuck for over 10 minutes, and overdue loans. Each card jumps to where it's dealt with (overdue opens the loans already filtered), and with nothing wrong it says "All clear". The counts come from one small query that uses indexes and stops at 100. Below it, automation health has a retry button for failed deliveries.

---

## 3. Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[Next.js App Router<br/>client components]
  end
  Clerk[(Clerk)]
  subgraph Convex
    Q[Queries / mutations<br/>role-checked]
    DB[(Tables + outbox)]
    S[[Scheduler]]
    A[deliver action]
    H[HTTP actions<br/>/n8n/*]
    C[[Crons: clock, outbox sweep]]
  end
  subgraph Docker
    N8N[n8n 3.4]
    MP[(Mailpit SMTP)]
  end

  UI -- sign in --> Clerk
  UI -- JWT over websocket --> Q
  Q --> DB
  Q -- same transaction: outbox row --> S
  S --> A
  A -- signed POST --> N8N
  N8N -- email --> MP
  N8N -- signed GET/POST --> H
  H --> DB
  C --> DB
```

**Request notification** (Convex → n8n):

```mermaid
sequenceDiagram
  participant B as Borrower (browser)
  participant M as Convex mutation
  participant O as outbox + scheduler
  participant D as deliver action
  participant N as n8n
  participant E as SMTP
  B->>M: loans.request
  M->>M: authorize, validate, rate-limit
  M->>O: insert loan + outbox row (one transaction)
  O->>D: runAfter(0)
  D->>D: lease event, build minimal payload, HMAC sign
  D->>N: POST /webhook/lendloop/loan-events
  N->>N: verify signature on raw body
  N-->>D: 202 (or 401 / 422 / 503)
  D->>O: delivered | retry with backoff | dead-letter
  N->>N: de-duplicate on eventId
  N->>E: email the lender
  N->>M: signed POST /n8n/notifications {eventId, sent}
```

**Overdue reminders** (n8n → Convex): the Schedule trigger fires daily at 09:00. n8n sends a signed `GET /n8n/overdue-loans` and Convex returns overdue loans not yet reminded today, each with a `reminderKey` (`loanId:date`). n8n emails each borrower, then sends a signed `POST /n8n/reminders {reminderKey, status}`, which is idempotent.

**Why a transactional outbox?** Convex mutations cannot call the network. Calling n8n directly from an action would lose events if the action failed after the mutation committed. Writing the outbox row in the same transaction as the state change means an event exists _if and only if_ the change happened. A scheduled action delivers it with retries, and a cron sweeper recovers anything stranded by a deploy.

**Why a clock table?** Convex re-runs a subscribed query only when data it read changes, so calling `Date.now()` in a query can return stale answers (and churns the query cache). A cron writes today's date into one document. Queries read it, so every open board re-renders exactly once, at midnight in the configured `LENDLOOP_TIMEZONE`.

### Errors and logging

**One error vocabulary.** Convex functions refuse with `ConvexError({ code, message })`: a stable code (`UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `VALIDATION`, `CONFLICT`, `LIMIT_REACHED`, `RATE_LIMITED`) the client branches on, and a message written for the user. Anything else is unexpected: the user gets a plain apology and a reference, never the raw error.

| Where it goes wrong                                              | What the user sees                                                                                                          | Way out                                        |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| A form or row action (`usePerform`)                              | The rule's own message: inline for forms, a toast for row actions                                                           | Change the input and resubmit                  |
| A live query refused mid-session (access revoked, session ended) | `(app)/error.tsx`, inside the app shell so navigation still works, worded by code                                           | Try again, sign in again, or back to the board |
| Account setup on first sign-in                                   | A notice with the reason when there is one                                                                                  | Try again (re-runs the sync)                   |
| The root layout itself                                           | `global-error.tsx`, which brings its own document and styles                                                                | Try again                                      |
| An unknown URL                                                   | A branded 404 page with a real 404 status                                                                                   | Home or the board                              |
| Convex unreachable while rendering the landing page              | The shelf says it can't be shown; the rest of the page renders                                                              | Refresh                                        |
| The connection drops                                             | "Reconnecting…" after a 2 s grace period; Convex queues writes and sends them on reconnect; "Back online" confirms, briefly | Automatic                                      |

**One log shape everywhere.** Every log line is a single JSON object with `level`, a stable dotted `event` and ids, codes, counts or durations: Convex functions (`convex/lib/log.ts`), Next server errors (`src/instrumentation.ts`, `onRequestError`) and the browser (`src/lib/report-error.ts`, also wired to uncaught errors and unhandled rejections). Examples: `loan.event_queued` for every loan transition, `outbox.dead_lettered`, `http.request` with status and duration, `http.request_rejected` with the reason, `authz.denied`, `rate_limit.hit`, `admin.*` for moderation.

- **No personal data in logs, even by mistake.** The logger redacts fields whose key names personal data or a secret (`email`, `displayName`, `note`, `reason`, `token`, `signature`…) and masks anything that looks like an email address in any other field. Caught errors are logged as their class and code, never their message, which can quote user input.
- **Traceable end to end.** Every `/n8n/*` call carries an `x-request-id` (n8n's, if it sends a well-formed one, otherwise a fresh UUID), echoed in the response and on its log line. The error page shows a reference (Next's digest, or Convex's request id) that matches a server log line, so a user's report finds the incident.
- **Expected outcomes aren't incidents.** Only unexpected errors are reported from the client: "those dates are taken" is a rule working, not something to page anyone about.
- **One seam for monitoring.** `reportError` is the single place a client SDK (Sentry, Datadog RUM) plugs in; Convex log streams forward the backend lines.

### Photos

A listing can have up to 3 photos; the first is the cover. Phone photos carry GPS coordinates, and LendLoop stores no locations, so the pipeline is built around removing them.

1. **In the browser** (`src/lib/photo-upload.ts`): the photo is decoded with `createImageBitmap` (which applies the EXIF rotation), scaled to at most 2048 px and re-encoded as WebP (JPEG where the browser can't write WebP). A 12 MP, 4.4 MB phone photo becomes about 370 KB in about 0.3 s. Re-encoding drops the camera's metadata before anything leaves the device. Each photo uploads as soon as it's picked, so saving the form doesn't wait.
2. **On the server** (`convex/photos.ts`, an HTTP action): signed in (the Convex token), under the rate limit and the cap on unsaved uploads, at most 2 MB (checked from the header, then while streaming), really a JPEG or WebP by its bytes and matching its label, 200 to 2048 px. Then `convex/lib/imageFile.ts` walks the file's structure without decoding pixels and rebuilds it from the parts needed to draw it: EXIF, XMP, IPTC, comments and anything after the end of the image (where a polyglot hides a second file) are dropped; the colour profile is kept. Only the cleaned copy is stored. Convex's upload URLs were not used because they store whatever is sent before any code can look at it.
3. **Attaching:** an upload is unsaved until a listing is saved with it. A listing accepts only the caller's own unsaved uploads or its own photos, and an id from anyone else is refused exactly like a missing one. Photos dropped on edit, and all photos of a deleted or removed listing, are deleted with their files. A cron deletes uploads never saved (a closed tab) after an hour.
4. **Serving** (`GET /photos/<key>`): the key is a random UUID, and a photo is served only while it's on a listing, with `nosniff`, a sandboxing CSP and `Cross-Origin-Resource-Policy: same-origin` (only the app's image optimiser fetches it). Convex's own file URLs tell caches to keep a file for 30 days; this route allows an hour, and Next's optimiser (pinned to this origin and path, no query strings, no redirects) keeps resized copies for the same hour. A deleted photo stops showing everywhere within the hour. The URL is unguessable but not secret, so photos go only to signed-in users: the public page has none.

**Fast by default.** The board loads only each listing's cover, at the size it's shown (48 px; 144 px files on a 3× phone, about 2 KB each) and only for rows near the screen. Nothing else loads until someone reaches for it: hovering, focusing or touching a cover fetches the tool panel's code and the first large photo. With a mouse the photo is usually there before the click lands (shown about 40 ms after it, on slow 4G); on a phone the fetch starts at the touch, and the first photo shows in about half a second on slow 4G. The other photos load once the first is in, and the full-screen view on a phone reuses the gallery's files. Measured on a throttled phone profile (slow 4G, 4× CPU) against the build before photos, time to content and layout shift were unchanged; the app's own JavaScript grew by 13 KB.

**For the person listing.** Pick several at once, drop them onto the form or paste them. Previews appear immediately from the device. A failed upload says why and offers _Try again_ when another attempt could help; the save button waits for uploads still running. Users are told when photos were left out (the limit, or a file that isn't a photo). iPhones convert HEIC to JPEG when picking for a web form, and Safari can open HEIC itself; Chrome and Firefox can't, and get a message saying what to do instead.

---

## 4. Roles and access control

| Action                                              | Anonymous | User                  | Admin                   |
| --------------------------------------------------- | --------- | --------------------- | ----------------------- |
| See available tools (name + category)               | ✅        | ✅                    | ✅                      |
| See board (owner first name, availability)          | ❌        | ✅                    | ✅                      |
| Create a listing                                    | ❌        | ✅                    | ✅                      |
| Edit / delete a listing                             | ❌        | own only              | own only                |
| Remove any listing (moderation, reason audited)     | ❌        | ❌                    | ✅                      |
| Request to borrow                                   | ❌        | others' tools         | others' tools           |
| Approve / decline                                   | ❌        | requests on own tools | requests on own tools   |
| Withdraw a pending request                          | ❌        | own requests          | own requests            |
| Mark returned                                       | ❌        | own tools (lender)    | ✅ (dispute resolution) |
| View all loans, users, audit log, automation health | ❌        | ❌                    | ✅                      |
| Grant Trusted Lender                                | ❌        | ❌                    | ✅                      |
| Grant admin role                                    | ❌        | ❌                    | ❌ (Convex CLI only)    |

**How it's enforced:**

- **Clerk authenticates; Convex authorizes.** Convex verifies the Clerk JWT (issuer, audience `convex`, signature, expiry). Roles live in the Convex `users` table, _not_ in the token, so revoking an admin takes effect on the next call instead of when a JWT expires. A test proves this.
- Every public function is built from `userQuery` / `userMutation` / `adminQuery` / `adminMutation` (`convex/lib/auth.ts`, using `convex-helpers` custom functions). Lint rule `@convex-dev/require-access-control` is on.
- Ownership rules are pure functions in `convex/lib/policy.ts`, table-tested, and called _after_ loading the document. The UI uses the same data only to hide buttons.
- Loans are private: probing someone else's loan id returns `NOT_FOUND`, not `FORBIDDEN`, so ids can't be enumerated.
- `users.syncCurrent` never touches `role` or `isTrustedLender`. Identity claims cannot grant privileges. The admin role can only be granted through an _internal_ mutation (`users:setRole`) by someone with deploy access, and the change is written to the audit log.
- **Only the lender can mark a loan returned** (or an admin resolving a dispute). If the borrower could do it, they could clear their own overdue status and silence reminders.
- Admins _moderate_ (remove with a reason). They do not edit other users' listings or decide on requests for tools they don't own.

---

## 5. n8n integration: security and reliability

### Workflows (`n8n/workflows/`)

| File                              | Trigger                                      | Does                                                                                                                                         |
| --------------------------------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `00-error-handler.json`           | Error Trigger                                | Redacts email addresses from the error text, sends a signed report to Convex (`/n8n/workflow-failures`, shown on the Admin page), emails ops |
| `01-loan-event-notification.json` | Webhook `POST /webhook/lendloop/loan-events` | Verify HMAC → 202 → de-duplicate on `eventId` → email the relevant person → signed write-back `sent`/`failed`                                |
| `02-overdue-reminders.json`       | Schedule `0 9 * * *` (+ manual)              | Signed fetch of overdue loans → email each borrower → signed, idempotent write-back per reminder                                             |

**Caching.** Live data isn't cached in the browser: Convex caches each query's result on the server and pushes a new one only when the data it read changes. That's why queries read today's date from the clock table, never `Date.now()`. Page shells are prerendered and cached (no personal data in them), and the landing page renders the public list on the server, then keeps it live. Built JS and CSS are cached for a year (their names change on every build). Photos are cached for an hour, the longest a deleted photo can linger, and the image optimiser keeps resized copies just as long. Email images are cached for a day.

**Emails** match the app: its logo, colours and survey-map background, a details table (tool, dates, the other person), and one button back to the right page. They're built from tables with inline styles so mail clients render them, with a plain-text version alongside. Both workflows paste the same layout block, and `pnpm check:n8n` fails if the two copies drift. Only `http(s)` links reach the button, and every name is escaped.

`pnpm automation:up` provisions everything: a one-shot `n8n-init` container seeds n8n's encryption keys, renders the SMTP credential from env vars into n8n's encrypted store, then imports and publishes the workflows.

### Signing (both directions)

```
x-lendloop-signature: t=<unix seconds>,v1=<hex HMAC-SHA256>
signed message:       `${t}.${METHOD}.${path}.${rawBody}`
```

- **Separate secret per direction** (`LENDLOOP_TO_N8N_SECRET`, `N8N_TO_LENDLOOP_SECRET`). A leaked n8n-side secret can't forge Convex → n8n events, and the reverse is also true.
- **The exact raw body is signed.** The n8n webhook uses `rawBody`, and Convex verifies `request.text()`. Neither side verifies re-serialised JSON.
- **Method + path are bound** into the signature, so a captured signature can't be replayed against another endpoint.
- **5-minute timestamp window** limits replay. Handlers are idempotent anyway, so a replay inside the window changes nothing.
- **Constant-time comparison** (`crypto.timingSafeEqual` in n8n, an XOR loop over Web Crypto in Convex).
- **Zero-downtime rotation:** Convex also accepts `N8N_TO_LENDLOOP_SECRET_PREVIOUS`.
- A known-answer test pins the scheme to an `openssl` HMAC so both implementations stay compatible.
- **Failures don't leak information:** both sides answer `{"error":{"code":"invalid_signature"}}`. The reason (`expired`, `mismatch`…) goes only to structured logs.

### Secrets never in code or exported JSON

- Code nodes read secrets from `$env` (container environment, `N8N_BLOCK_ENV_ACCESS_IN_NODE=false`, `NODE_FUNCTION_ALLOW_BUILTIN=crypto`). No secret is typed into a node parameter.
- SMTP credentials are rendered from env vars into a temp file at first boot, imported (n8n encrypts them with `N8N_ENCRYPTION_KEY`), and then deleted. Workflows reference credentials by `{id, name}` only.
- **`pnpm check:n8n` (in CI)** fails on long hex strings, API keys, JWTs, private keys or real email addresses anywhere in a workflow, and on non-empty `pinData`, `staticData`, `shared` (owner info) or `meta.instanceId`. It also checks that each credential block is `{id,name}` only, that both emails share the same layout, that every HTTP and email node retries, that the webhook uses `rawBody`, and that every workflow has the error workflow set. It was tested against a deliberately leaky file.
- `pnpm n8n:export` exports workflows edited in the n8n UI and strips instance and owner data before they are committed.

### Idempotency

| Write-back                   | Key                                                                | Duplicate behaviour                                                                         |
| ---------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| Notification result          | `eventId` (`evt_<outboxId>`) + status                              | second report → `{"result":"duplicate"}`, no new activity row                               |
| Reminder result              | `reminderKey` = `loanId:YYYY-MM-DD`                                | one row per loan per day; `failed`→`sent` upgrades; a late `failed` never downgrades `sent` |
| Workflow failure             | n8n `executionId`                                                  | one row per execution                                                                       |
| Same-day re-run of reminders | Convex excludes loans with a `sent` reminder for today             | no duplicate email                                                                          |
| Convex redelivers an event   | n8n _Remove Duplicates_ (seen in previous executions) on `eventId` | no duplicate email                                                                          |

### Failure handling: nothing fails silently

| Failure                                        | What happens                                                                                                                                           | Where you see it                                                                   |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| n8n down / 5xx / timeout / 429                 | Convex retries with exponential backoff + jitter (30 s → 2 h, 6 attempts), then dead-letters                                                           | Admin → Automation: queued count, _Failed deliveries_ with **Retry**               |
| Bad signature / misconfigured URL (4xx)        | Not retried (retrying won't fix config); dead-lettered at once                                                                                         | Admin → Failed deliveries (`http_401`)                                             |
| Recipient has no verified email                | Dead-lettered as _undeliverable_                                                                                                                       | Loan activity: "Lender has no verified email"                                      |
| SMTP down                                      | n8n retries 3× (5 s apart), writes back `failed`, then fails the run → error workflow                                                                  | Loan activity ("Couldn't notify lender"), Admin → Failed n8n executions, ops email |
| Write-back to Convex fails                     | HTTP node retries 4×, then the run fails → error workflow                                                                                              | Admin + ops email                                                                  |
| Reminder failed                                | Recorded as `failed`; picked up again on the next run                                                                                                  | Loan activity "Overdue reminder failed"                                            |
| Scheduled delivery lost (deploy mid-retry)     | Cron sweeper re-schedules stale `pending` and expired leases                                                                                           | n/a (self-healing)                                                                 |
| Delivery worker dies mid-send (crash, timeout) | Its lease expires and the sweeper retries; every claim counts as an attempt, so at the limit it's dead-lettered (`worker_lost`), never retried forever | Admin → Failed deliveries                                                          |
| Convex misconfigured (e.g. invalid `APP_URL`)  | A counted retry with backoff (`config_invalid`), then a dead letter                                                                                    | Admin → Failed deliveries, `outbox.*` logs                                         |
| Anything the sender didn't anticipate          | Caught, logged as `outbox.send_failed`, and retried as `unexpected_error`                                                                              | Logs, then Admin if it persists                                                    |
| Concurrent deliveries of one event             | Lease (`claimForDelivery` mutation) + n8n de-duplication                                                                                               | n/a                                                                                |

---

## 6. Security and data-minimisation decisions

| Decision                                                                                                             | Why                                                                                                                                                                                            |
| -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public query returns **only `name` + `category`** of tools available today, enforced by a Convex `returns` validator | Visitors who aren't signed in learn nothing about owners. The validator makes it impossible to add a field by accident, because Convex rejects the response. Tested.                           |
| Signed-in users see **first name + Trusted badge**, never emails                                                     | Neighbours need to recognise each other, not contact each other outside the app                                                                                                                |
| Requesters see **booked date ranges, not who booked**                                                                | They need to know when the tool is free, not who has it                                                                                                                                        |
| Profiles and borrower records are **totals only**: never who, what or when                                           | Enough to trust a neighbour, without a history anyone can browse. A borrower's record is shown only to the lender of their pending request, not to admins.                                     |
| A lender's profile is looked up **by one of their tools**, not a user id                                             | The board never sends user ids, so they can't be collected or guessed. Answer speed is shown only when it's good news.                                                                         |
| n8n event payload = recipient email + first name, the other party's first name, tool name, dates, one link           | n8n only needs these to send one email. No other email addresses, no notes, no descriptions, no internal user ids. The lender reads the borrower's note and record in the app, behind sign-in. |
| Outbox stores **ids only**; contact details are resolved at send time                                                | No PII copies sitting in a queue table; deleted users are simply undeliverable                                                                                                                 |
| Emails name the other party by first name only, and carry one button back to the app                                 | Enough to act on ("Sam wants to borrow your drill"). A forwarded email reveals no contact details, and nothing the app doesn't already show members                                            |
| User-controlled text is HTML-escaped in emails                                                                       | Prevents HTML injection through tool names and first names                                                                                                                                     |
| Error workflow **redacts email addresses** before reporting                                                          | Error messages often echo payloads                                                                                                                                                             |
| n8n `saveDataSuccessExecution: none` + 7-day pruning of failed runs                                                  | Execution logs would otherwise keep every recipient email indefinitely                                                                                                                         |
| Structured logs with ids/enums only, plus a redaction backstop (`convex/lib/log.ts`)                                 | No PII or secrets in log pipelines, even from a careless call: personal-data keys are redacted and stray email addresses masked                                                                |
| Only **verified** emails are stored                                                                                  | Notifications can't be pointed at someone else's inbox                                                                                                                                         |
| **Rate limits** (`@convex-dev/rate-limiter`) on requests, decisions, listing writes                                  | Without them, request/cancel loops could flood a neighbour's inbox _through our own n8n pipeline_ (email-bombing)                                                                              |
| Input length limits + whitespace normalisation server-side                                                           | Forms mirror the limits only for UX                                                                                                                                                            |
| Stable error codes, user-safe messages (`ConvexError`)                                                               | Clients branch on codes. Internals never reach the browser.                                                                                                                                    |
| Security headers (`X-Frame-Options: DENY`, `nosniff`, HSTS, `Referrer-Policy`, `Permissions-Policy`) + CSP           | CSP is built by Clerk's middleware, which merges Clerk's required sources with Convex `https`/`wss` origins. It ships **Report-Only** first (see production notes).                            |
| Ports bound to `127.0.0.1` in docker-compose                                                                         | Local n8n/Mailpit are never exposed to the LAN                                                                                                                                                 |
| Webhook auth is HMAC in code, not n8n header auth                                                                    | Header auth is a static bearer: replayable and not bound to the body                                                                                                                           |
| Photos are stripped of EXIF/XMP/IPTC on the device **and** on the server; only the cleaned copy is stored            | GPS coordinates in a phone photo would reveal where a lender lives. The server check doesn't trust the client.                                                                                 |
| Photo uploads go through a checked HTTP action, not an upload URL; type by magic bytes, size and pixel limits        | Nothing unchecked is ever stored, and an HTML or SVG file can't be passed off as a photo                                                                                                       |
| Photos are served only while on a listing, cacheable for an hour; never on the public page                           | Deleting a photo takes effect everywhere within the hour, and photos stay among signed-in neighbours                                                                                           |

A STRIDE-style threat model is in [`docs/threat-model.md`](docs/threat-model.md).

---

## 7. Environment variables

**Next.js (`.env.local`)**, template in `.env.example`:

| Variable                            | Required | Purpose                                                                                                                      |
| ----------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_CONVEX_URL`            | ✅       | Convex client URL (written by `npx convex dev`)                                                                              |
| `NEXT_PUBLIC_CONVEX_SITE_URL`       | ✅       | Convex HTTP actions URL: photo uploads and photos (written by `npx convex dev`; derived from a `.convex.cloud` URL if unset) |
| `CONVEX_DEPLOYMENT`                 | dev      | Used by the Convex CLI                                                                                                       |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | ✅       | Clerk browser key                                                                                                            |
| `CLERK_SECRET_KEY`                  | ✅       | Clerk server key (server-only, never bundled)                                                                                |
| `NEXT_PUBLIC_SITE_URL`              | prod     | Public origin for canonical URLs, the sitemap and link previews. Falls back to Vercel's production domain, then localhost    |

**Convex deployment** (`npx convex env set`). Declared and typed in `convex/convex.config.ts`, so a deploy fails if a required one is missing. Format checks are in `convex/lib/config.ts`.

| Variable                          | Required | Purpose                                                                                         |
| --------------------------------- | -------- | ----------------------------------------------------------------------------------------------- |
| `CLERK_JWT_ISSUER_DOMAIN`         | ✅       | Clerk Frontend API URL. Convex validates JWTs against it.                                       |
| `APP_URL`                         | –        | Links in emails, and the only origin allowed to upload photos (default `http://localhost:3000`) |
| `LENDLOOP_TIMEZONE`               | –        | IANA zone that defines "today" and "overdue" (default `UTC`)                                    |
| `N8N_LOAN_EVENTS_WEBHOOK_URL`     | –        | n8n webhook. While unset, events wait in the outbox and the Admin page warns.                   |
| `LENDLOOP_TO_N8N_SECRET`          | –        | HMAC secret, Convex → n8n (≥ 32 chars)                                                          |
| `N8N_TO_LENDLOOP_SECRET`          | –        | HMAC secret, n8n → Convex (≥ 32 chars). While unset, `/n8n/*` answers 503.                      |
| `N8N_TO_LENDLOOP_SECRET_PREVIOUS` | –        | Accepted during rotation                                                                        |

**n8n (`n8n/.env`)**, generated by `pnpm setup:local`, template in `n8n/.env.example`:

| Variable                                                         | Purpose                                                                                                                                              |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `N8N_ENCRYPTION_KEY`                                             | Encrypts n8n's credential store                                                                                                                      |
| `LENDLOOP_TO_N8N_SECRET`, `N8N_TO_LENDLOOP_SECRET`               | Must match Convex                                                                                                                                    |
| `LENDLOOP_CONVEX_SITE_URL`                                       | Convex HTTP actions URL as seen from Docker (`http://host.docker.internal:3211` for the local backend, `https://<deployment>.convex.site` for cloud) |
| `LENDLOOP_SMTP_*`                                                | Optional real SMTP. Defaults to Mailpit.                                                                                                             |
| `LENDLOOP_TIMEZONE`, `LENDLOOP_OPS_EMAIL`, `LENDLOOP_FROM_EMAIL` | Schedule time zone, error-alert inbox, sender                                                                                                        |

> Using a **cloud** Convex dev deployment instead of the local backend? Convex must be able to reach your n8n webhook, so expose n8n with a tunnel (e.g. `cloudflared tunnel --url http://localhost:5678`) and set `N8N_LOAN_EVENTS_WEBHOOK_URL` to the tunnel URL. On n8n Cloud, `$env` is not available: use n8n Variables or a custom credential for the two secrets instead.

---

## 8. Testing and quality

```bash
pnpm verify   # prettier · eslint · tsc · vitest · n8n guard
pnpm build    # production build
```

The 224 tests run in under a second: Convex functions against an in-memory Convex (`convex-test`, edge runtime), plus the client's pure helpers. They cover:

- **Authorization:** anonymous access rejected; users can't edit, delete, approve, decline or mark returned on resources they don't own; admins can't edit others' listings or decide on others' requests; non-admins rejected from every admin function; a revoked admin loses access on the very next call; profile sync can't escalate privileges; strangers get `NOT_FOUND` for others' loans.
- **Data minimisation:** the public list has exactly `{name, category}`; the board contains no emails; the n8n payload contains no borrower email, note or description; a lender profile holds only a first name and totals, and needs sign-in; a borrower's record goes only to the lender of a pending request, never to the borrower or admins.
- **Loan rules:** past, reversed, too-long and too-far-ahead periods (including the day-90 boundary); overlap is inclusive; the state machine allows no illegal transitions (an approved loan can't be withdrawn or declined); auto-decline of conflicting requests; delete is blocked while a loan is outstanding and declines waiting requests; a deleted listing can't be requested; passed dates can be declined but not approved; an early return frees the remaining dates; a late loan holds the tool until it's returned; notes are tidied and capped; the open-request cap.
- **Moderation and delivery:** an admin removal keeps a loan already under way closable; a removal needs a reason; an event for someone without an email is never sent and shows as undeliverable on the loan.
- **Search:** names and descriptions both match, name matches first; the category filter applies; removed listings never show; a shared link to one tool needs sign-in, and a mangled or deleted id comes back empty; admin filters match every word in any order, ignoring case and accents.
- **Track records:** only loans that went out count; late means back after the end date or still out past it; the request being decided isn't part of its own record; declines the system made aren't the lender's answers; answer speed needs three answers and is hidden when slower than a day.
- **Client helpers:** the date picker's conversions round-trip every day for three years (leap day included) without slipping across time zones; date and relative-time formatting; update, record, due-date and loan-story lines worded for whoever is looking.
- **Outbox:** the payload is signed and its signature verifies; retries and backoff on 5xx; dead letter after max attempts; immediate dead letter on 401; no double send; admin retry; bad configuration is a counted retry, not an endless loop; a worker that keeps dying is dead-lettered at the limit; a live lease is never taken over.
- **HTTP endpoints:** unsigned, wrong-secret and replayed (stale) requests are rejected; malformed payloads get `422` and malformed JSON `400`, without details; a body over the limit in bytes is refused even when short in characters; reminder idempotency, including no downgrade and the upgrade path; notification and failure idempotency; request ids are echoed or minted, and every request is logged with its status and duration, never its body.
- **Logging and error reporting:** fields naming personal data or secrets are redacted and stray email addresses masked; errors are logged by class and code, never message; the client reports only unexpected errors, as one line without the message, with the reference that matches the server log.
- **Photos:** EXIF, GPS, names and comments are stripped from real JPEG and WebP files, which still decode; HTML, SVG and a WebP labelled JPEG are refused; size limits in bytes and pixels; only the app's origin may upload (preflight included); the unsaved cap and the upload rate limit; a listing accepts only your own uploads, at most 3, each once; edits reorder and drop photos and delete the files; a photo is served only while on a listing, never before it's saved or after it's deleted; the public list stays photo-free; unsaved uploads are swept after an hour.
- **Tool icons:** names pick the right icon ("hammer drill" is a drill, "saw horse" is a clamp, "coffee grinder" is coffee), and a name that matches nothing falls back to its category's icon.
- **Signatures:** known-answer vector vs `openssl`; tampered body, path or method; rotation; malformed headers; constant-time comparison.
- **Platform:** queries only see a new day when the clock ticks, then update reactively; time-zone handling; rate-limit bursts and refill; validation failures don't spend tokens.

Manual end-to-end runs (documented in §1, _Try the whole flow_) were done against a live stack: local Convex backend, n8n 3.4.1 and Mailpit. They covered delivery, forged requests (401 on both sides), duplicate reminder runs (one email), an SMTP outage (failed write-back + error workflow + admin visibility) and recovery of events that failed earlier, via backoff.

---

## 9. Project structure

```
convex/
  schema.ts            tables + indexes (comments explain non-obvious ones)
  convex.config.ts     typed env declaration + rate-limiter component
  auth.config.ts       Clerk JWT verification
  tools.ts loans.ts admin.ts users.ts people.ts   public API (thin)
  photos.ts            photo upload and serving (HTTP actions), unsaved-upload sweep
  automation.ts        internal write-back functions behind /n8n/*
  outbox.ts            claim → sign → POST → classify → retry/dead-letter
  http.ts              signed HTTP endpoints for n8n
  crons.ts clock.ts    calendar clock + outbox sweeper
  seed.ts              demo data (internal)
  lib/                 auth wrappers, policy, loan rules, signature, config,
                       rate limits, return validators (views), errors, logging,
                       imageFile.ts (photo checks and metadata stripping),
                       track.ts (track records, totals only)
  *.test.ts            convex-test suites
src/
  app/                 routes: / (public), (app)/board|listings|requests|incoming|admin;
                       error.tsx, global-error.tsx, not-found.tsx
  features/            board, tools, loans, admin views and dialogs
  components/          app shell, UI primitives (native <dialog>), icons, error panel
  lib/                 formatting, mutation helper with toasts, error reporting, env
  instrumentation.ts   server error logging (onRequestError)
  instrumentation-client.ts  uncaught browser errors → reportError
  proxy.ts             Clerk middleware + CSP (Next 16 "proxy")
n8n/
  workflows/           exported workflow JSON (sanitised)
  scripts/             first-boot provisioning (credentials + import + publish)
scripts/               setup-local.sh, check-n8n-workflows.mjs, n8n-export.mjs
docker-compose.yml     n8n + Mailpit
```

---

## 10. Decisions and trade-offs

- **Convex functions are the security boundary, not Next.js.** All data flows through Convex over a websocket, so route protection in Next.js is UX only. Following Clerk's current guidance (path matchers are deprecated in favour of resource-level checks), `proxy.ts` does no path-based auth. Signed out, the app shell shows its own sign-in card in place of the page, with how a loan works below it, and a shared link survives sign-in or sign-up. Sign-in and sign-up are in-app pages (`/sign-in`, `/sign-up`) and Clerk is pointed at them, so no step goes to Clerk's slower hosted pages. Convex checks every call.
- **Roles in Convex, not Clerk metadata.** Revocation is immediate, roles are auditable, and there's no reliance on custom JWT claims.
- **A custom outbox instead of calling n8n from an action, or using a component.** I considered `@convex-dev/workpool` / `action-retrier`. I chose an explicit outbox table because the product needs per-event state admins can see, manual retry, dead-letter classification (4xx vs 5xx) and stable event ids for n8n de-duplication. At higher volume I'd put Workpool behind it for concurrency control.
- **Respond 202 after verification, then process.** This acknowledges fast and keeps Convex's retry loop from multiplying n8n's. n8n owns retries after acceptance, and failures surface through the write-back + error workflow. Exactly one component retries at each hop.
- **Reminder idempotency key = loan + calendar day.** This gives "at most one reminder per loan per day" even across manual re-runs, and lets a failed reminder be retried.
- **Soft deletes for listings.** Loan history stays intact for both parties and for admins.
- **Mailpit instead of a real provider.** Anyone running it sees real emails with zero accounts and no risk of emailing real people. Swapping in a real provider takes 4 env vars.
- **A working-records look instead of a SaaS template.** Warm manila paper, Red Hat Display/Text with Red Hat Mono for dates, ruled tables and state chips (green is in, an outline is out, tangerine needs a hand). Every colour, face, radius and duration is a token (`src/app/tokens.css`). The hero map is generated on the server from a height field (marching-squares contours, a hedge, a stream), so it costs no client JavaScript. It deliberately carries no pins: LendLoop stores no locations. The 404 page is a workshop pegboard drawn with the app's own tool icons: each tool hangs from its peg and casts a soft shadow, except the one that's out, which is only a dashed outline. Its "Out 404" tag hangs over the saw's handle, so the blade and teeth stay readable; it swings once and settles (still under reduced motion), sized in container units so it keeps its share of the slot on a phone. It's pure markup and CSS.
- **Phones get their own navigation, not a squeezed desktop one.** Below 768px the destinations move to a bottom tab bar in thumb reach (icon plus short label, safe-area aware). The tangerine pill slides behind the current icon, and the Incoming tab shows how many requests wait for an answer. The bar steps aside while the on-screen keyboard is up. The page, the connection notice and toasts read one `--bottom-chrome` variable to stay above it. Tables restack as cards with short values two to a line, and dialogs become bottom sheets whose buttons stay pinned under the thumb. On Android the keyboard resizes the page (`interactive-widget=resizes-content`). iOS ignores that, so the dialog measures the keyboard from `visualViewport` and lifts the sheet above it, keeping the field being typed in visible.
- **Native `<dialog>` instead of a component library.** The browser provides focus trap, Escape handling and an inert background. There are few dependencies and nothing hand-rolled to get wrong.
- **A late loan holds the tool until it's marked returned.** A loan's booked dates alone would let a tool that never came back be requested and approved for today. So an approved, unreturned loan past its end date counts as occupying the tool through today: requests from tomorrow are fine, and approval waits for the return. The board says "Not back yet" (tangerine only for the owner, who has to chase it).
- **One date-picker dependency.** The request dialog uses `react-day-picker` for an accessible range grid (keyboard, screen-reader labels), styled entirely with the app's tokens. Booked days are struck through and a range can't span them. Its "today" comes from the server's clock (`clock.today`), so a browser in another time zone can't pick a day the server calls past. Other choices are shown as chips (radio inputs), not dropdowns. Condition is a scale rather than a list: five steps from New to Well used, each with a small meter of the life left in the tool. The highlight slides to the chosen step, and a line below says what that condition promises a borrower (for Fair and Well used, it asks the lender to note quirks). The options are still native radios, and each one's meaning is read out with it.
- **Photos are cleaned by walking the file, not by decoding and re-encoding on the server.** Convex functions have no image library, and decoding untrusted images is the riskier code to run. Re-encoding happens on the device, where the pixels already are; the server rebuilds the file from known-good parts and refuses anything it doesn't recognise. The cost is that only JPEG and WebP are accepted, which is all the browser ever sends.
- **Out of scope by choice:** pagination beyond bounded lists (200 board items, 100 loans per view; search still reaches every listing), in-app messaging.

---

## 11. What I'd change for production

**Platform and deploy**

- Separate Convex dev/prod deployments with `npx convex deploy` from CI, and preview deployments per PR. Clerk production instance on a custom domain.
- n8n in **queue mode** (Redis + Postgres, separate main/worker/webhook processes) with **external task runners** (`N8N_RUNNERS_MODE=external`; internal mode is deprecated). Run it behind TLS with `N8N_SECURE_COOKIE` on, and put the editor behind SSO/VPN. Only `/webhook/*` would be public.
- Real email provider (SES/Postmark) with SPF/DKIM/DMARC. Transactional templates with unsubscribe preferences.

**Security**

- Promote the CSP from Report-Only to enforcing after a staging soak, with a `report-to` endpoint.
- Secrets in a manager (AWS Secrets Manager / Doppler) synced to Convex env and n8n, with a rotation runbook (already supported through `*_PREVIOUS`).
- Sync users with Clerk webhooks (`user.deleted` → delete/anonymise data, verified with Svix) in addition to sync-on-sign-in.
- Data retention: purge delivered outbox rows and old activity after N days. Data export and deletion endpoints.
- Admin step-up auth (Clerk reverification) for moderation and role changes.

**Reliability and observability**

- Convex log streams → Datadog (or Axiom). Sentry behind `reportError` on the client and in Convex. Alerts on dead-letter count > 0, oldest pending event > 10 min, `authz.denied` and `rate_limit.hit` spikes, and an n8n failure rate threshold. Pass n8n's execution id as `x-request-id` so one execution reads as one trace.
- Synthetic check: a heartbeat event through the whole pipeline every 15 minutes.
- Use Workpool for outbound concurrency limits. Paginate the board, loans and admin lists (`.paginate`) and denormalise availability onto tools for large boards.
- Playwright E2E against a preview deployment with Clerk testing tokens, and axe accessibility checks.

**Product**

- Pickup/return handshake (borrower marks "returned", lender confirms), in-app messaging, deposits, ratings feeding Trusted Lender automatically.
- Photos: automated moderation before a photo is shown (an image classifier for nudity and faces), a CDN in front of the photo route, and AVIF for a further saving on supporting browsers.

---

## 12. Author

**Sabbir Rahman Bhuiyan**, Full-Stack Software Engineer and AI Developer. Based in Dhaka, Bangladesh (GMT+6).

|           |                                                                            |
| --------- | -------------------------------------------------------------------------- |
| Portfolio | [sabbirbhuiyan.com](https://sabbirbhuiyan.com)                             |
| Email     | [sabbir0806@gmail.com](mailto:sabbir0806@gmail.com)                        |
| GitHub    | [github.com/sabbirBhuiyan](https://github.com/sabbirBhuiyan)               |
| LinkedIn  | [linkedin.com/in/sabbirbhuiyan08](https://linkedin.com/in/sabbirbhuiyan08) |

Questions about any decision in this repo are welcome by email.

---

_LendLoop is a fictional product. The neighbours in the demo data are made up._
