# One Bite — Security Documentation

Production security audit and hardening record for the One Bite Restaurant
Website and Admin CMS (Next.js 16, TypeScript, PostgreSQL, Prisma 7,
Cloudinary, Tailwind CSS).

This document describes the controls that are **implemented and tested** in
the codebase, how to configure them in production, the verification results,
and the risks that remain. It intentionally contains no secret values.

## 1. Authentication and sessions

- **Password hashing:** Argon2id (`@node-rs/argon2`, memory 19 MiB, 2
  iterations, parallelism 1 — OWASP second recommended profile). Legacy
  scrypt hashes are still verified so existing administrator passwords keep
  working, and are transparently upgraded to Argon2id on next login
  (`lib/password.ts`). Unknown accounts are checked against a precomputed
  dummy Argon2id hash so login timing does not reveal account existence.
- **Sessions:** opaque 256-bit random tokens; only SHA-256 hashes are stored
  in the `Session` table. Cookies are `HttpOnly`, `SameSite=Lax`, `Secure`
  in production, 8-hour server-side expiry. Re-login revokes the previous
  token (fixation protection); logout deletes the session row.
- **Two-factor authentication (TOTP):** RFC 6238 authenticator-app support
  with one-time recovery codes. Secrets are encrypted at rest with
  AES-256-GCM under a key derived from `AUTH_SECRET`; recovery codes are
  stored only as SHA-256 hashes and are single-use. After a correct password,
  a 5-minute single-purpose challenge (`LoginChallenge`, cookie scoped to
  `/api/session`) must be completed before a session is issued. Attempts are
  capped at 5, and failures are audit logged. Enable it from
  **Admin → Security** (opt-in per administrator).
- **Password change:** `POST /api/admin/security` (`action: "password"`)
  verifies the current password, requires ≥ 12 characters for the new one,
  and revokes **all other sessions** for the account.
- **No self-registration:** administrators are provisioned only by the
  `admin:setup` script (`scripts/admin.ts`) with env-provided credentials.
- **Throttling:** login is limited per site, per email, and per IP
  (DB-backed `Attempt` table, works correctly on serverless deployments);
  HTTP 429 is returned when exceeded.

## 2. Admin route and API security

- Every `/api/admin/*` handler calls `requireAdminApi()` (`lib/auth.ts`):
  same-origin check plus a valid server-side session; 401 when
  unauthenticated, 403 for foreign origins. Unauthorized attempts are audit
  logged (`admin.unauthorized`).
- Every admin page under `app/admin/(panel)` calls `requireAdmin()`, which
  redirects to `/admin/login`.
- `proxy.ts` (Next.js 16 Proxy convention) adds defense in depth: an
  optimistic cookie-presence check (401 for `/api/admin/*`, redirect for
  `/admin/*` except `/admin/login`). It is **not** the authorization
  boundary — handlers always re-check the session against the database.
- Private admin responses are never cached: API responses carry
  `Cache-Control: no-store`, and the proxy sets `no-store` for `/admin/*`.
- No role tiers exist (single administrator model); the guard above is the
  single authorization gate for all CRUD.

## 3. Database security

- All access goes through Prisma parameterized queries. There is no raw SQL
  in application code (`$queryRaw`/`$executeRawUnsafe` are unused).
- Every mutation input is validated with strict Zod schemas (unknown fields
  rejected — mass-assignment safe; slugs, URLs, phone, social links, and
  category relations are validated).
- Password hashes, TOTP secrets, and recovery-code hashes are never selected
  into API responses (explicit `select`s / settings shapes only).
- Schema changes in this hardening were additive only
  (`20261212174652_security_hardening`); existing records are preserved.
- **Production:** use a managed PostgreSQL URL with `?sslmode=require`, a
  least-privilege runtime user (below), and enable provider backups. Manual
  backup example:
  `pg_dump "$DATABASE_URL" -Fc -f onebite-backup.dump`

Least-privilege database users (run once on the production database):

```sql
-- Migration user (DDL + DML), used only for deploys:
-- CREATE USER onebite_migrator WITH LOGIN PASSWORD '<secret>';
-- GRANT ALL PRIVILEGES ON DATABASE onebite TO onebite_migrator;

-- Runtime user (DML only, no DDL):
CREATE USER onebite_app WITH LOGIN PASSWORD '<secret>';
GRANT CONNECT ON DATABASE onebite TO onebite_app;
GRANT USAGE ON SCHEMA public TO onebite_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO onebite_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO onebite_app;
```

## 4. Image and video upload security

- Banner uploads use **signed direct-to-Cloudinary uploads**: signatures are
  generated only on the backend (`/api/admin/banner-uploads`), the API
  secret never leaves the server, and `public_id` values are generated
  server-side. There is no unsigned-preset usage in code; on the Cloudinary
  console, disable unused unsigned upload presets and restrict folders.
- Allowed types: JPG/PNG/WebP images (10 MiB) and MP4/WebM videos (250 MiB)
  for banners; the media library accepts JPG/PNG/WebP (4 MiB), re-encodes
  through `sharp` (rejecting SVG/scripts/executables and stripping metadata)
  and always stores WebP. Uploaded banner assets are verified against the
  ticket (format, byte size, dimensions, duration, `res.cloudinary.com`
  host) before publishing.
- No remote-URL fetching/SRF surface: media can only be uploaded as request
  bodies or via the signed flow above.
- Deletion is admin-only and server-mediated; orphaned assets are queued in
  `MediaCleanup` and removed by the cleanup cron. Upload endpoints are rate
  limited per administrator.

## 5. Web application security

- **SQL injection:** parameterized Prisma queries only (tested).
- **XSS:** all CMS/user text is rendered as React text (auto-escaped); the
  only inline script is a constant theme snippet covered by a CSP hash
  (tested stored + reflected).
- **CSRF:** same-origin (`Origin`) enforcement on every mutation (tested,
  403) plus `SameSite=Lax` cookies.
- **IDOR / broken access control:** every admin object operation requires a
  session; unknown IDs return 404 without mutating anything (tested).
- **Clickjacking:** `X-Frame-Options: DENY` + CSP `frame-ancestors 'none'`.
- **Open redirect:** post-login navigation is fixed to `/admin`; banner
  button URLs must be site-relative paths or credential-free HTTPS URLs.
- **Mass assignment:** strict Zod objects everywhere (tested).
- **Session hijacking/fixation:** hashed-token store, previous-token
  revocation on login, revocation of other sessions on password change
  (tested).
- **Brute force:** DB-backed per-email/per-IP/site limits returning 429
  (tested). Path traversal: no user-controlled filesystem paths exist.

## 6. Security headers

Set in `next.config.ts` and `proxy.ts`:

- `Content-Security-Policy` (per-request nonce + `strict-dynamic`, SHA-256
  hash for the constant theme script, `object-src 'none'`,
  `frame-ancestors 'none'`, Cloudinary image/media/connect sources, Google
  Maps frame sources; `upgrade-insecure-requests` on HTTPS in production).
- `Strict-Transport-Security: max-age=31536000; includeSubDomains`
  (production only).
- `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
  `Referrer-Policy: strict-origin-when-cross-origin`,
  `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
- `x-powered-by` removed (`poweredByHeader: false`).

Note: `style-src` includes `'unsafe-inline'` because Tailwind/sonner inject
runtime style elements; `script-src` remains nonce/hash based.

## 7. Rate limiting and spam protection

All limits are persisted in PostgreSQL (`Attempt` table), so they are
correct across serverless instances: login (site/email/IP), enquiries
(site/email/IP), banner-upload signing, media uploads, password change,
TOTP verify, and TOTP challenge attempts (5 per challenge). Exceeding a
limit returns HTTP 429. Client IP is taken from `x-vercel-forwarded-for`
(trusted on Vercel), then `x-forwarded-for` / `x-real-ip`, validated against
a strict IP pattern.

## 8. Environment and secret security

- Secrets (`DATABASE_URL`, `CLOUDINARY_URL`, `AUTH_SECRET`, `CRON_SECRET`)
  are server-side only; **no `NEXT_PUBLIC_*` variables are used anywhere**.
- `.env*` is gitignored (with `!.env.example`); `.env.example` contains
  placeholders only. No git repository exists in this workspace yet — if you
  initialize one, the ignore rules are already in place. Local `.env.local`
  / `.env.admin.local` files on this machine hold the real development
  secrets; **rotate the Cloudinary secret and database password if this
  machine or project folder was ever shared**, and never commit them.
- `instrumentation.ts` validates required variables at startup: missing
  `DATABASE_URL`/`CLOUDINARY_URL` are reported (and `DATABASE_URL` is fatal
  in production); missing `AUTH_SECRET`/`CRON_SECRET` are fatal errors in
  production configuration guidance (TOTP refuses to enroll without
  `AUTH_SECRET`).
- Source scan: no hardcoded credentials were found in application code.

## 9. Dependency security

- `npm audit`: **0 vulnerabilities** (info/low/moderate/high/critical).
  No `npm audit fix --force` was needed or used.
- The `effect` npm override pins `@prisma/config`'s dependency to 3.22.6
  (transitive build tooling only; reviewed and retained for Prisma 7
  compatibility).
- Install scripts blocked by the local npm policy are `@prisma/engines`,
  `prisma`, and `esbuild` (first-party build tooling; the Prisma client and
  `tsx` were verified working).
- Node `>=22.12.0` (LTS) is required by `engines`; keep it current.
- New runtime dependencies added for this hardening: `@node-rs/argon2`
  (prebuilt NAPI Argon2id) and `qrcode` (pure JS, TOTP enrollment) —
  audit remains clean.

## 10. Audit logs

The `AuditLog` table records (never secrets/passwords/tokens/codes):
`login.success`, `login.failed`, `login.totp_required`, `totp.verified`,
`totp.recovery_used`, `totp.failed`, `totp.enabled`, `totp.disabled`,
`totp.recovery_regenerated`, `password.changed`, `logout`,
`admin.unauthorized`, `entry.created/updated/deleted`,
`banner.created/updated/deleted/changed`,
`media.uploaded/replaced/deleted`, and `settings.updated`, with admin id,
a small whitelisted detail string, and client IP. Logging is best-effort
and never breaks a request.

## 11. Production deployment (Vercel / Render)

1. Set env vars: `DATABASE_URL` (with `?sslmode=require`), `CLOUDINARY_URL`,
   `AUTH_SECRET` (long random), `CRON_SECRET` (long random; the cron job
   must send `Authorization: Bearer <CRON_SECRET>`). Optionally `APP_ORIGIN`.
2. Run migrations with the migration DB user; serve traffic with the
   least-privilege runtime user (§3). Enable managed DB backups.
3. Enable two-factor authentication for every administrator
   (Admin → Security) and use a unique ≥ 16-character admin password
   (`npm run admin:setup` to (re)provision).
4. Enable MFA on the GitHub, Vercel/Render, and Cloudinary accounts, and
   turn on Vercel Deployment Protection / firewall rules for previews.
5. In Cloudinary: disable unsigned upload presets you do not use, restrict
   upload folders (`onebite/uploads`, `onebite/banners`), and rotate the API
   secret if it was ever shared.
6. Keep `npm audit`, `npm run test:security`, `npm run test:smoke`, and
   `npm run test:banner-media` in CI/release checks.

## 12. Security testing

`npm run test:security` (local-only; asserts the target database is the
local `onebite_db`) covers: unauthenticated page/API access, malformed and
unknown sessions, session fixation/revocation, CSRF (403), SQL injection,
stored/reflected XSS, mass assignment, IDOR-safe deletes, malicious and
oversized uploads, password-change flow, sensitive-field exposure, the full
TOTP lifecycle (setup → enforced login → recovery-code disable),
brute-force 429, cron auth, security headers (incl. HSTS when
`SECURITY_PROD=1`), and audit-log presence.

Latest verification results (development server and production build):

| Check | Dev | Production build |
| --- | --- | --- |
| `npm run test:security` | 16/16 groups pass | 16/16 groups pass |
| `npm run test:smoke` | 9/9 groups pass | 9/9 groups pass |
| `npm run test:banner-media` | 13/13 groups pass | 13/13 groups pass |
| `npm run typecheck` | pass | pass (in build) |
| `npm run lint` | pass | — |
| `npm audit` | 0 vulnerabilities | 0 vulnerabilities |
| `prisma validate` | pass | — |
| `npm run build` | — | pass |

One test-harness bug was found and fixed during verification (binary upload
helper sent an empty body); the oversized-upload 413 behavior was confirmed
working after the fix.

## 13. Remaining risks and honest limitations

- **Not hack-proof.** No application is. Residual risks include: dependency
  zero-days (mitigated by audit-clean pinned versions), account takeover via
  phishing/malware on the administrator's device (TOTP helps; hardware keys
  would help more), and platform misconfiguration (see §11 checklist).
- **TOTP is opt-in.** Until an administrator enrolls, login is
  password-only (with throttling + Argon2id). Enable it in production.
- **`CRON_SECRET` is not set in the local dev environment** (the startup
  hook warns). The banner-cleanup cron correctly rejects requests until it
  is configured.
- **Rate limiting trusts proxy IP headers.** Correct on Vercel; on a
  misconfigured host, `x-forwarded-for` could be spoofed (per-email limits
  and account lockout resistance still apply).
- **Single administrator role.** There are no read-only/support roles;
  compromise of the sole account is full compromise. Audit logs show who
  did what, after the fact.
- **Backups are procedural, not automated in-repo.** Use provider backups
  and/or the `pg_dump` procedure in §3; test a restore.
- **Scratch scripts:** several `scripts/tmp-*.mjs` files from earlier
  manual debugging exist in the workspace (local only, not shipped in the
  app). Review and delete them; do not commit them. They were not part of
  this audit's scope beyond noting their presence.
- **Local secrets hygiene:** real development secrets exist in `.env.local`
  and `.env.admin.local` on this machine (gitignored). Rotate them if the
  machine/folder was shared (see §8).
- `SameSite=Lax` (rather than `Strict`) was kept for administrator
  usability; CSRF is additionally blocked by same-origin checks on every
  mutation.
