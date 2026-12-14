import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { audit } from "./audit";
import { clientIp, HttpError, verifyOrigin } from "./http";
import { decryptSecret, hashRecoveryCode, verifyTotp } from "./totp";

const cookieName = "onebite_session";
const challengeCookie = "onebite_totp";
const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export async function currentAdmin() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: digest(token) },
    select: { expiresAt: true, admin: { select: { id: true, email: true } } },
  });
  return session && session.expiresAt > new Date() ? session.admin : null;
}
export async function requireAdmin() {
  const user = await currentAdmin();
  if (!user) redirect("/admin/login");
  return user;
}
// Server-side guard used by every /api/admin/* handler: same-origin check
// (always required for mutations, enforced when an Origin is sent for safe
// methods) plus a valid session. Unauthorized attempts are audit logged.
export async function requireAdminApi(req: Request) {
  if (req.method !== "GET" && req.method !== "HEAD") verifyOrigin(req);
  else if (req.headers.get("origin")) verifyOrigin(req);
  const admin = await currentAdmin();
  if (!admin) {
    await audit(
      null,
      "admin.unauthorized",
      req.method + " " + new URL(req.url).pathname,
      clientIp(req),
    );
    throw new HttpError(401, "Please sign in to the restaurant CMS.");
  }
  return admin;
}
export async function login(adminId: string) {
  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + 8 * 3600000);
  const jar = await cookies();
  const previous = jar.get(cookieName)?.value;
  await db.$transaction([
    db.session.deleteMany({
      where: {
        OR: [
          { expiresAt: { lte: new Date() } },
          ...(previous ? [{ tokenHash: digest(previous) }] : []),
        ],
      },
    }),
    db.loginChallenge.deleteMany({ where: { adminId } }),
    db.session.create({
      data: { adminId, tokenHash: digest(token), expiresAt: expires },
    }),
  ]);
  jar.set(cookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  });
  // Note: deliberately only one cookies().set() per response — the
  // challenge cookie expires on its own within 5 minutes and its row is
  // deleted above, so clearing it here is unnecessary.
}
// After a correct password, administrators with two-factor authentication
// enabled get a short-lived, single-purpose challenge instead of a session.
export async function createLoginChallenge(adminId: string) {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 5 * 60000);
  const jar = await cookies();
  await db.$transaction([
    db.loginChallenge.deleteMany({
      where: { OR: [{ expiresAt: { lte: new Date() } }, { adminId }] },
    }),
    db.loginChallenge.create({
      data: { tokenHash: digest(token), adminId, expiresAt },
    }),
  ]);
  jar.set(challengeCookie, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/session",
    expires: expiresAt,
  });
}
export async function completeLoginChallenge(code: string, ip: string) {
  const fail = (): never => {
    throw new HttpError(401, "Invalid or expired verification code.");
  };
  const jar = await cookies();
  const token = jar.get(challengeCookie)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) fail();
  const challenge = await db.loginChallenge.findUnique({
    where: { tokenHash: digest(token!) },
    include: {
      admin: {
        select: {
          id: true,
          totpSecret: true,
          totpEnabled: true,
          recoveryCodeHashes: true,
        },
      },
    },
  });
  if (!challenge) fail();
  const row = challenge!;
  if (row.expiresAt <= new Date() || row.attempts >= 5) {
    await db.loginChallenge
      .delete({ where: { tokenHash: row.tokenHash } })
      .catch(() => {});
    fail();
  }
  const admin = row.admin;
  const value = code.trim();
  let ok = false;
  let viaRecovery = false;
  if (admin.totpEnabled && admin.totpSecret && /^\d{6}$/.test(value)) {
    try {
      ok = verifyTotp(decryptSecret(admin.totpSecret), value);
    } catch {
      ok = false;
    }
  }
  if (!ok && admin.recoveryCodeHashes.length > 0) {
    const hash = hashRecoveryCode(value);
    if (admin.recoveryCodeHashes.includes(hash)) {
      ok = true;
      viaRecovery = true;
      await db.admin.update({
        where: { id: admin.id },
        data: {
          recoveryCodeHashes: admin.recoveryCodeHashes.filter(
            (entry) => entry !== hash,
          ),
        },
      });
    }
  }
  if (!ok) {
    await db.loginChallenge.update({
      where: { tokenHash: row.tokenHash },
      data: { attempts: { increment: 1 } },
    });
    await audit(admin.id, "totp.failed", "", ip);
    fail();
  }
  await db.loginChallenge.delete({ where: { tokenHash: row.tokenHash } });
  await audit(admin.id, viaRecovery ? "totp.recovery_used" : "totp.verified", "", ip);
  return admin.id;
}
export async function logout() {
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;
  if (token)
    await db.session.deleteMany({ where: { tokenHash: digest(token) } });
  jar.delete(cookieName);
}
export async function limit(key: string, max: number, minutes: number) {
  const id = digest(key);
  const now = new Date();
  const end = new Date(now.getTime() + minutes * 60000);
  await db.attempt.deleteMany({ where: { expiresAt: { lte: now } } });
  const row = await db.attempt.upsert({
    where: { key: id },
    create: { key: id, hits: 1, expiresAt: end },
    update: { hits: { increment: 1 } },
  });
  if (row.hits > max)
    throw new HttpError(429, "Too many requests. Please try again later.");
}
