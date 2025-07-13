# Trim user flow

This is the account and navigation flow of the app as built, with the places where it differs from the generic flow it was adapted from. Trim is SaaS and AI spend management, so "projects" became workspaces (organizations), "templates" became the vendor catalogue and CSV import templates, and "products" became integrations.

## Map

| Step | Where | Notes |
|---|---|---|
| Landing | `/` (static, `public/landing/index.html`) | Sign up and Log in buttons, links to every public page |
| Public pages | `/explore`, `/pricing`, `/about`, `/contact`, `/docs` | Static HTML via rewrites in `next.config.js`. Pricing has Free, Plus and Pro; plan buttons go to `/signup?plan=...`. Contact is a mailto form (not saved). Each page ends with Sign up / Log in |
| Sign up | `/signup` | Name (optional), work email, password (8+). A chosen plan shows as a banner. Creates the user, their own workspace (they own it), logs them in and sends a verification email that does not block anything |
| Log in | `/login` | Email and password. Forgot password, Sign up, Google/GitHub buttons only if configured, "Reactivate and log in" for deactivated accounts, "Explore demo workspace" (seeded Acme owner) outside production. Returns to the page first requested (`?next=`), else dashboard, or onboarding if unfinished |
| Email verification | `/verify-email?token=` | Single-use link (24 h). Banner in the app to resend. Needed to create API keys and use emailed codes |
| Two-factor | `/verify-otp` | After a correct password if 2FA is on: authenticator code, emailed 6-digit code, or recovery code. Turned on later in Security |
| OAuth | `/api/v1/auth/oauth/<google or github>/start` | Only when `GOOGLE_CLIENT_ID/SECRET` or `GITHUB_CLIENT_ID/SECRET` are set. Those users are marked verified |
| Password recovery | `/forgot-password`, `/reset-password?token=` | Same answer for known and unknown emails. Reset signs out every session |
| Onboarding | `/onboarding` | Forced until finished. 1 Profile (name, company, role), 2 Preferences (spend focus, theme, email choices), 3 Initial setup (workspace name, reporting currency, region), 4 Launch checklist |
| Dashboard | `/dashboard` | Counts, monthly spend and savings, quick actions (Import a CSV, Run analysis, Create API key, Get help), Get started checklist, plan usage meters, recent activity |
| Sections | `/subscriptions`, `/ai-spend`, `/invoices`, `/recommendations`, `/imports`, `/integrations`, `/vendors`, `/analytics` | The former tabs of the console are routes now; same views |
| Account | `/notifications`, `/messages`, `/profile`, `/settings`, `/billing`, `/security`, `/help` | See below |
| Lifecycle | Settings, Danger zone; log out in the sidebar | |

Launch checklist (derived from real data): set up workspace, verify email, import first CSV, run a cost analysis, approve a recommendation, create an API key.

### Sections adapted from the generic flow

- Projects: workspaces = organizations. A user can belong to several; the top bar switches between them, Settings lists them and lets an owner rename the current one and set currency and region.
- Products: Integrations (OpenAI, Anthropic, AWS, ...). The plan limits how many can be connected.
- Explore (in app): Vendors, the vendor catalogue of the workspace. The public Explore page is static.
- Analytics: the existing spend summary (`DashboardView`) on `/analytics`.
- Files: CSV Imports (`/imports`). There is no generic private file store, so upload/download/delete of arbitrary files is not built.
- Notifications and Messages: as specified. Messages are support threads (new, reply, close, reopen). There is no live agent; a thread gets an automatic acknowledgement.
- Role switcher in the top bar is kept (the existing RBAC test aid). It changes the user's role in the current workspace.

## Account pages

- **Settings**: language, time zone, theme (stored; the UI has no dark theme yet), email notification choices, workspaces, and the danger zone.
- **Billing** (simulated, no money moves): current plan, upgrade/downgrade, cancel at period end and resume, simulated cards (Luhn-checked, only brand, last four and expiry are kept), invoices (records of simulated charges, numbered `SIM-...`). A paid plan without a card is refused (402); signing up with a paid plan adds a simulated 4242 card.
- **Plans**: Free (15 tracked subscriptions, 3 CSV imports a month, 1 integration, 1 API key), Plus $49 (150, 30, 5, 5), Pro $149 (unlimited, unlimited, unlimited, 25 keys). Plans differ only in usage limits, not features. Usage is counted in the current workspace (API keys per user). Hitting a limit returns `PLAN_LIMIT` with a message. Downgrades that would exceed the lower plan are refused. Seeded demo accounts are exempt. Limits are enforced on: creating a subscription, staging an import, connecting a new integration, creating an API key.
- **Security**: authenticator app with recovery codes, emailed code, change password (signs out other devices), sessions list with revoke and "revoke all others", API keys (shown once, stored as hashes; created only with a verified email).
- **Help**: searchable help articles and a support request form that opens a thread.
- **Profile**: personal info, connected accounts note, activity history.

## Lifecycle

- Logout revokes the server-side session and clears the cookie.
- Deactivate (password): signs out everywhere, API keys stop, data kept. Logging in offers "Reactivate and log in".
- Delete (password): permanently removes the user, sessions, keys and personal records. Workspaces: a workspace where the user is the only member is deleted with all its data. A workspace with other members stays; if the user was its only owner, the longest-standing admin (else member) becomes owner, and savings verifications the user signed are re-attributed to that person. Deletion is `POST /api/v1/account/delete`.
- Seeded demo accounts (`isDemo`) cannot be deactivated, deleted, or change password or 2FA.

## Rules

| Rule | Where it is enforced |
|---|---|
| Logged-out user on a protected page goes to login and returns there | `src/proxy.ts` (cookie test, `?next=`) and `(app)` layout (real session check) |
| Unfinished onboarding redirects every page to onboarding | `(app)/layout.tsx`; `(onboarding)` layout redirects finished users away |
| Logged-in user opening login or signup goes to the dashboard | `(auth)/layout.tsx` (`homeFor`) |
| Unknown addresses go to dashboard (logged in) or login (logged out) | `app/[...rest]/page.tsx`; `/api/*` stays a real 404 |
| API keys and email codes need a verified email | `requireVerifiedEmail` in `lib/identity/service.ts`; keys are also refused at use time if the email is unverified |
| Destructive actions need password confirmation | `confirmIdentity` (deactivate, delete, disable 2FA, regenerate recovery codes, change password) |

Security: bcrypt (cost 12) password hashing; verification/reset tokens, emailed codes, recovery codes and API keys are stored only as peppered SHA-256 hashes; the authenticator secret is AES-256-GCM encrypted; own RFC 6238 TOTP with replay protection; sessions are server-side rows (revocable, expire in 7 days) and the cookie is an HttpOnly, SameSite=Lax signed token that points at the row; state-changing API calls from another origin are refused in `proxy.ts` (Bearer calls are exempt); login, signup, reset, 2FA and support endpoints are rate limited; login and password reset give the same answer for unknown and known emails.

## Differences from the app before this flow

- The console no longer logs in silently as the demo user. `/dashboard` requires a session; the demo is one click on the login page ("Explore demo workspace", seeded `owner@acme.com`, shown outside production or with `DEMO_LOGIN=on`).
- Session tokens now need a live session row. A Bearer token returned by login keeps working while the session is valid; a signed token without a row is refused. `src/lib/auth/isolation.test.ts` was updated for this (its spoof test now uses a real session row, plus a new check that a rowless token is refused).
- `/api/v1/auth/register` no longer requires an organization name or currency; it creates `"<name>'s workspace"` (rename it in onboarding step 3).
- The seed marks its users as demo accounts (verified, onboarded, Pro limits waived).

## Limitations

- Rate limits are held in process memory, so they apply per server instance. For a multi-instance or serverless deployment swap `src/lib/rate-limit.ts` for a shared store.
- Mail is never sent. Messages are logged to the console and stored for `/dev/mail` outside production (or with `MAIL_DEV_OUTBOX=1`). In a production build without that flag the outbox is off and links appear only in the server log.
- Billing is simulated. OAuth code paths are written but unexercised without real provider credentials.
- Prisma migrations: this repo uses `prisma db push` (no migrations folder), so the schema change is additive in `schema.prisma` and `prisma/sql/account_flow.sql` holds the equivalent SQL plus a backfill for databases that already have users.

## Running it locally

```bash
npm install
cp .env.example .env            # set DATABASE_URL, TEST_DATABASE_URL, APP_SECRET
npm run db:generate
npm run db:push                 # or run prisma/sql/account_flow.sql on an existing database
npm run db:seed                 # WIPES the target database, then adds Acme and Globex demo data
npm run dev                     # http://localhost:3001
```

Sign up at `/signup`, open `/dev/mail` for the verification link, finish onboarding. Demo login: `owner@acme.com` / `password123`.

## Tests

```bash
npm test
```

- `src/lib/account/account-rules.test.ts`, `totp.test.ts`: plans and limits, password policy, hashing, encryption, rate limiting, Luhn, help search, `safeNext`, `homeFor`, and the `proxy.ts` rules (redirect with return path, cross-origin refusal).
- `src/lib/account/account-flow.test.ts`: database flow through the real route handlers: signup/verify/login, same-answer login errors, rate limit, sessions and revoke, workspace switch, recovery, change password, 2FA with recovery codes, API keys and the verified-email rule, plan limits and simulated billing, onboarding steps, workspace edit rights, support, deactivate/reactivate, deletion (sole and shared workspaces), demo protection.
- Existing tests keep running (`isolation.test.ts` needs the seeded data).

Database tests need `TEST_DATABASE_URL` (vitest copies it into `DATABASE_URL`) and the seed applied. They skip when it is not set. They create users under `@trim.test` and remove them afterwards. Use a scratch database, not one you care about:

```bash
createdb trim_test_local
DATABASE_URL=postgresql://localhost:5432/trim_test_local npx prisma db push
DATABASE_URL=postgresql://localhost:5432/trim_test_local npx tsx prisma/seed.ts
TEST_DATABASE_URL=postgresql://localhost:5432/trim_test_local npm test
```

Lint is not configured (`next lint` was removed in Next 16 and there is no ESLint config in the repo); use `npx tsc --noEmit`.
