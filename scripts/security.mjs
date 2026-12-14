import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { config } from "dotenv";
import pg from "pg";

// Local-only security test suite for the One Bite admin CMS and website.
// Targets http://localhost:3000 (dev or production build). Creates and
// removes its own records; restores the original admin password afterwards.
config({ path: [".env.local", ".env", ".env.admin.local"], quiet: true });
const origin = "http://localhost:3000";
const tag = "sec-" + randomUUID();
let groups = 0;
function pass(message) {
  groups++;
  console.log("PASS", message);
}
const dbUrl = new URL(process.env.DATABASE_URL);
assert.ok(
  ["localhost", "127.0.0.1", "[::1]"].includes(dbUrl.hostname) &&
    dbUrl.pathname === "/onebite_db",
  "This test targets the local restaurant database only.",
);
assert.ok(
  process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD,
  "Configure admin credentials (.env.admin.local) for the security test.",
);
assert.ok(process.env.AUTH_SECRET, "AUTH_SECRET is required for TOTP tests.");

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
async function db(sql, params = []) {
  return pool.query(sql, params);
}
// Fresh rate-limit budget per run (local test database only).
await db('DELETE FROM "Attempt"');

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function base32decode(input) {
  let bits = 0,
    value = 0;
  const out = [];
  for (const ch of input.toUpperCase().replace(/[^A-Z2-7]/g, "")) {
    value = (value << 5) | ALPHABET.indexOf(ch);
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}
function totpCode(secretBase32) {
  const key = base32decode(secretBase32);
  const counter = Math.floor(Date.now() / 30000);
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac("sha1", key).update(message).digest();
  const offset = digest[digest.length - 1] & 15;
  const binary =
    ((digest[offset] & 127) << 24) |
    ((digest[offset + 1] & 255) << 16) |
    ((digest[offset + 2] & 255) << 8) |
    (digest[offset + 3] & 255);
  return String(binary % 1000000).padStart(6, "0");
}

async function raw(path, { method = "GET", data, cookie = "", headers = {}, binary } = {}) {
  const response = await fetch(origin + path, {
    method,
    redirect: "manual",
    headers: {
      origin,
      ...(binary ? { "content-type": "image/webp" } : data !== undefined ? { "content-type": "application/json" } : {}),
      ...(cookie ? { cookie } : {}),
      ...headers,
    },
    body: binary ? binary : data === undefined ? undefined : JSON.stringify(data),
  });
  const text = await response.text();
  let body = {};
  try {
    body = JSON.parse(text);
  } catch {}
  const setCookie = response.headers.get("set-cookie") ?? "";
  const cookies = {};
  for (const part of setCookie.split(/,(?=\s*[^;,]+=)/)) {
    const [kv] = part.trim().split(";");
    const eq = kv.indexOf("=");
    if (eq > 0) cookies[kv.slice(0, eq)] = kv.slice(eq + 1);
  }
  return { status: response.status, body, text, headers: response.headers, cookies, setCookie };
}
async function login(password = process.env.ADMIN_PASSWORD, cookie = "") {
  const res = await raw("/api/session", {
    method: "POST",
    data: { email: process.env.ADMIN_EMAIL, password },
    cookie,
  });
  return res;
}
function expectStatus(res, expected, label) {
  assert.equal(res.status, expected, label + " (got " + res.status + ": " + res.text.slice(0, 200) + ")");
}

async function main() {
  // 1. Unauthenticated admin page redirects to login; login page renders.
  let res = await raw("/admin");
  expectStatus(res, 307, "GET /admin without session redirects");
  assert.ok((res.headers.get("location") ?? "").includes("/admin/login"), "redirect target is the login page");
  res = await raw("/admin/login");
  expectStatus(res, 200, "GET /admin/login renders");
  pass("Admin pages require a session; login page is reachable");

  // 2. Unauthenticated admin API calls are rejected for every method.
  for (const method of ["GET", "POST", "PUT", "DELETE", "PATCH"]) {
    const r = await raw("/api/admin/dishes", { method, data: method === "GET" ? undefined : {} });
    expectStatus(r, 401, method + " /api/admin/dishes without session");
  }
  // Malformed cookie and well-formed but unknown session token.
  res = await raw("/api/admin/dishes", { cookie: "onebite_session=abc" });
  expectStatus(res, 401, "Malformed session cookie rejected");
  res = await raw("/api/admin/dishes", { cookie: "onebite_session=" + "0".repeat(64) });
  expectStatus(res, 401, "Unknown session token rejected");
  assert.deepEqual(Object.keys(res.body), ["error"], "Error body leaks no internals/stack");
  pass("Admin API rejects missing, malformed and unknown sessions with 401");

  // 3. Cron endpoint requires the bearer secret.
  res = await raw("/api/cron/banner-cleanup");
  expectStatus(res, 401, "Cron without secret rejected");
  res = await raw("/api/cron/banner-cleanup", { headers: { authorization: "Bearer wrong-secret" } });
  expectStatus(res, 401, "Cron with wrong secret rejected");
  pass("Cron endpoint requires CRON_SECRET");

  // 4. Security headers on the public site.
  res = await raw("/");
  const csp = res.headers.get("content-security-policy") ?? "";
  assert.ok(csp.includes("default-src 'self'"), "CSP default-src");
  assert.ok(csp.includes("frame-ancestors 'none'"), "CSP frame-ancestors");
  assert.ok(csp.includes("https://res.cloudinary.com"), "CSP allows Cloudinary media");
  assert.ok(csp.includes("https://maps.google.com"), "CSP allows Google Maps frames");
  assert.equal(res.headers.get("x-content-type-options"), "nosniff", "XCTO");
  assert.equal(res.headers.get("x-frame-options"), "DENY", "XFO");
  assert.ok(res.headers.get("referrer-policy"), "Referrer-Policy present");
  assert.ok(res.headers.get("permissions-policy"), "Permissions-Policy present");
  assert.equal(res.headers.get("x-powered-by"), null, "No server version header");
  if (process.env.SECURITY_PROD === "1")
    assert.ok((res.headers.get("strict-transport-security") ?? "").includes("max-age="), "HSTS in production");
  pass("Security headers (CSP, XCTO, XFO, Referrer, Permissions, no x-powered-by" + (process.env.SECURITY_PROD === "1" ? ", HSTS" : "") + ")");

  // 5. Login, cookie flags, session fixation protection, logout revocation.
  let first = await login();
  expectStatus(first, 200, "Login with valid credentials");
  assert.ok(first.setCookie.includes("HttpOnly"), "Session cookie HttpOnly");
  assert.ok(first.setCookie.includes("SameSite=lax"), "Session cookie SameSite");
  const cookieA = "onebite_session=" + first.cookies.onebite_session;
  let second = await login(process.env.ADMIN_PASSWORD, cookieA);
  expectStatus(second, 200, "Second login");
  const cookieB = "onebite_session=" + second.cookies.onebite_session;
  res = await raw("/api/admin/dishes", { cookie: cookieA });
  expectStatus(res, 401, "Previous session revoked on re-login (fixation protection)");
  res = await raw("/api/admin/dishes", { cookie: cookieB });
  expectStatus(res, 200, "Current session works");
  pass("Session cookie flags, fixation protection and revocation");

  // CSRF: foreign Origin with a valid session must be refused.
  res = await raw("/api/admin/settings", {
    method: "PUT",
    data: {},
    cookie: cookieB,
    headers: { origin: "https://evil.example" },
  });
  expectStatus(res, 403, "Foreign-origin mutation refused");
  res = await raw("/api/session", {
    method: "POST",
    data: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD },
    headers: { origin: "https://evil.example" },
  });
  expectStatus(res, 403, "Foreign-origin login refused");
  pass("CSRF protection via same-origin checks (403)");

  // 6. SQL injection attempts are inert, and payloads are stored as data.
  res = await raw("/api/session", {
    method: "POST",
    data: { email: "' OR '1'='1", password: "whatever" },
  });
  assert.ok(res.status === 422 || res.status === 401, "SQLi login email rejected");
  assert.ok(!res.setCookie.includes("onebite_session="), "No session issued for SQLi attempt");
  const enquiry = {
    name: "QA",
    email: tag + "@example.invalid",
    message: "Test'; DROP TABLE \"Enquiry\"; -- payload",
  };
  res = await raw("/api/enquiries", { method: "POST", data: enquiry });
  expectStatus(res, 201, "Enquiry with SQL payload accepted as data");
  const inbox = (await raw("/api/admin/enquiries", { cookie: cookieB })).body;
  const stored = inbox.find((m) => m.email === enquiry.email);
  assert.ok(stored, "Enquiry stored in inbox");
  assert.equal(stored.message, enquiry.message, "Payload stored verbatim as text");
  res = await raw("/api/admin/enquiries/" + stored.id, { method: "DELETE", cookie: cookieB });
  expectStatus(res, 200, "Test enquiry cleaned up");
  pass("SQL injection inert (parameterized queries, literal storage)");

  // 7. Stored + reflected XSS are escaped by React.
  const xssTitle = "<script>alert(1)</script>";
  res = await raw("/api/admin/testimonials", {
    method: "POST",
    cookie: cookieB,
    data: {
      title: xssTitle,
      slug: tag + "-xss",
      description: "<img src=x onerror=alert(1)>",
      published: true,
      sample: true,
    },
  });
  expectStatus(res, 201, "Testimonial with XSS payload created by admin");
  const xssId = res.body.id;
  const home = (await raw("/")).text;
  assert.ok(!home.includes("<script>alert(1)</script>"), "Raw script payload not present on homepage");
  assert.ok(home.includes("&lt;script&gt;alert(1)"), "Payload escaped on homepage");
  res = await raw("/menu?category=" + encodeURIComponent("<script>alert(2)</script>"));
  expectStatus(res, 200, "Reflected category renders safely");
  assert.ok(!res.text.includes("<script>alert(2)</script>"), "Reflected payload escaped");
  res = await raw("/api/admin/testimonials/" + xssId, { method: "DELETE", cookie: cookieB });
  expectStatus(res, 200, "XSS test testimonial cleaned up");
  pass("Stored and reflected XSS escaped");

  // 8. Mass assignment and input validation.
  res = await raw("/api/admin/dishes", {
    method: "POST",
    cookie: cookieB,
    data: { title: "QA", slug: tag, categoryId: "x", role: "admin" },
  });
  expectStatus(res, 422, "Unknown field rejected (strict schema)");
  res = await raw("/api/admin/dishes", {
    method: "POST",
    cookie: cookieB,
    data: { title: "QA", slug: "Bad Slug!", categoryId: "x" },
  });
  expectStatus(res, 422, "Invalid slug rejected");
  res = await raw("/api/enquiries", {
    method: "POST",
    data: { name: "QA", email: tag + "2@example.invalid", message: "Long enough message.", isAdmin: true },
  });
  expectStatus(res, 422, "Enquiry mass assignment rejected");
  pass("Strict input validation (mass assignment, slug rules)");

  // 9. IDOR + unauthorized destructive calls.
  res = await raw("/api/admin/media/cm000000000000000000000", { method: "DELETE", cookie: cookieB });
  expectStatus(res, 404, "Deleting unknown media id is 404, not success");
  res = await raw("/api/admin/banner-uploads", {
    method: "DELETE",
    data: { id: randomUUID() },
  });
  expectStatus(res, 401, "Unauthenticated upload-ticket deletion refused");
  pass("IDOR-safe identifiers and unauthorized deletion refused");

  // 10. Malicious uploads.
  res = await raw("/api/admin/media?label=" + tag, {
    method: "POST",
    cookie: cookieB,
    binary: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>'),
  });
  expectStatus(res, 422, "SVG payload rejected");
  res = await raw("/api/admin/media?label=" + tag, {
    method: "POST",
    cookie: cookieB,
    binary: Buffer.from("not an image at all"),
  });
  expectStatus(res, 422, "Non-image bytes rejected");
  res = await raw("/api/admin/media?label=" + tag, {
    method: "POST",
    cookie: cookieB,
    binary: Buffer.alloc(5 * 1024 * 1024, 1),
  });
  expectStatus(res, 413, "Oversized body rejected");
  pass("Malicious and oversized uploads rejected (422/413)");

  // 11. Secure password change flow (restores original password).
  const original = process.env.ADMIN_PASSWORD;
  const temporary = "Tmp-" + randomUUID() + "-long-password";
  res = await raw("/api/admin/security", {
    method: "POST",
    cookie: cookieB,
    data: { action: "password", current: "definitely-wrong-password", next: temporary },
  });
  expectStatus(res, 401, "Password change with wrong current password refused");
  res = await raw("/api/admin/security", {
    method: "POST",
    cookie: cookieB,
    data: { action: "password", current: original, next: temporary },
  });
  expectStatus(res, 200, "Password change accepted");
  res = await login(original);
  expectStatus(res, 401, "Old password no longer works");
  res = await login(temporary);
  expectStatus(res, 200, "New password works");
  const cookieC = "onebite_session=" + res.cookies.onebite_session;
  res = await raw("/api/admin/security", {
    method: "POST",
    cookie: cookieC,
    data: { action: "password", current: temporary, next: original },
  });
  expectStatus(res, 200, "Password restored");
  res = await login(original);
  expectStatus(res, 200, "Restored password works");
  pass("Password change verifies current password and rotates credentials");

  // 12. Sensitive data exposure: security status shape.
  const cookieNow = "onebite_session=" + res.cookies.onebite_session;
  res = await raw("/api/admin/security", { cookie: cookieNow });
  expectStatus(res, 200, "Security status readable by admin");
  assert.deepEqual(Object.keys(res.body).sort(), ["recoveryCodesRemaining", "totpEnabled"], "Only safe fields exposed");
  assert.ok(!JSON.stringify(res.body).includes("argon2id"), "No password hash material in response");
  pass("No sensitive fields exposed by security endpoint");

  // 13. Full TOTP lifecycle: setup, enable, enforced login, disable.
  res = await raw("/api/admin/security", { method: "POST", cookie: cookieNow, data: { action: "totp_setup" } });
  expectStatus(res, 200, "TOTP setup returns enrollment data");
  assert.match(res.body.secret, /^[A-Z2-7]{16,}$/, "Base32 secret format");
  assert.ok(String(res.body.qr).startsWith("data:image/png"), "QR data URL provided");
  const secret = res.body.secret;
  res = await raw("/api/admin/security", {
    method: "POST",
    cookie: cookieNow,
    data: { action: "totp_enable", code: "000000" },
  });
  expectStatus(res, 401, "Wrong TOTP code cannot enable");
  res = await raw("/api/admin/security", {
    method: "POST",
    cookie: cookieNow,
    data: { action: "totp_enable", code: totpCode(secret) },
  });
  expectStatus(res, 200, "Correct TOTP code enables two-factor auth");
  const recoveryCodes = res.body.recoveryCodes;
  assert.equal(recoveryCodes.length, 8, "Eight recovery codes generated");
  for (const code of recoveryCodes) assert.match(code, /^[A-Z2-9]{5}-[A-Z2-9]{5}$/);

  let totpLogin = await login(original);
  expectStatus(totpLogin, 200, "Password step succeeds");
  assert.equal(totpLogin.body.totpRequired, true, "Second factor required");
  assert.ok(totpLogin.cookies.onebite_totp, "Challenge cookie issued");
  assert.ok(!totpLogin.cookies.onebite_session, "No session before second factor");
  const challengeCookie = "onebite_totp=" + totpLogin.cookies.onebite_totp;
  res = await raw("/api/admin/dishes", { cookie: challengeCookie });
  expectStatus(res, 401, "Challenge cookie alone grants no access");
  res = await raw("/api/session/totp", {
    method: "POST",
    cookie: challengeCookie,
    data: { code: "000000" },
  });
  expectStatus(res, 401, "Wrong verification code rejected");
  res = await raw("/api/session/totp", {
    method: "POST",
    cookie: challengeCookie,
    data: { code: totpCode(secret) },
  });
  expectStatus(res, 200, "Correct verification code completes login");
  const cookieT = "onebite_session=" + res.cookies.onebite_session;
  res = await raw("/api/admin/dishes", { cookie: cookieT });
  expectStatus(res, 200, "Session works after second factor");

  // Disable again with password + a fresh recovery code (restores state).
  res = await raw("/api/admin/security", {
    method: "POST",
    cookie: cookieT,
    data: { action: "totp_disable", password: original, code: recoveryCodes[0] },
  });
  expectStatus(res, 200, "Two-factor auth disabled with recovery code");
  res = await raw("/api/admin/security", { cookie: cookieT });
  assert.equal(res.body.totpEnabled, false, "Two-factor auth off after disable");
  pass("TOTP enrollment, enforced second-step login, recovery-code disable");

  // 14. Brute-force throttling (isolated identity so the real admin is safe).
  const bruteEmail = "brute-" + randomUUID() + "@example.com";
  let last;
  for (let i = 0; i < 14; i++) {
    last = await raw("/api/session", {
      method: "POST",
      data: { email: bruteEmail, password: "wrong-password-" + i },
    });
    if (i < 12) assert.equal(last.status, 401, "Attempt " + (i + 1) + " gets 401");
  }
  assert.equal(last.status, 429, "Attempts beyond the limit get 429");
  pass("Login brute-force throttled with HTTP 429");

  // 15. Logout revocation, then audit-log verification.
  res = await raw("/api/session", { method: "DELETE", cookie: cookieT });
  expectStatus(res, 200, "Logout succeeds");
  res = await raw("/api/admin/dishes", { cookie: cookieT });
  expectStatus(res, 401, "Session revoked after logout");
  const auditRows = await db('SELECT "action" FROM "AuditLog" ORDER BY "createdAt" DESC LIMIT 100');
  const actions = new Set(auditRows.rows.map((r) => r.action));
  for (const expected of ["login.success", "login.failed", "logout", "password.changed", "totp.enabled", "totp.disabled", "admin.unauthorized"])
    assert.ok(actions.has(expected), "Audit log contains " + expected);
  pass("Logout revokes session; audit log records security events");

  console.log(groups + " security groups passed.");
}

main()
  .catch((err) => {
    console.error(
      err instanceof assert.AssertionError
        ? err.message
        : "Security verification failed: " + err.name + " " + err.message,
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end().catch(() => {});
  });
