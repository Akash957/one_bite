import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import QRCode from "qrcode";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { limit, requireAdminApi } from "@/lib/auth";
import { checkPassword, hashPassword } from "@/lib/password";
import { clientIp, HttpError, json, respond } from "@/lib/http";
import { securityInput } from "@/lib/validation";
import {
  decryptSecret,
  encryptSecret,
  generateRecoveryCodes,
  generateTotpSecret,
  hashRecoveryCode,
  otpauthUri,
  verifyTotp,
} from "@/lib/totp";

const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");

type SecondFactorRow = {
  totpSecret: string | null;
  totpEnabled: boolean;
  recoveryCodeHashes: string[];
};

async function verifySecondFactor(
  adminId: string,
  row: SecondFactorRow,
  code: string,
) {
  if (!row.totpEnabled || !row.totpSecret)
    throw new HttpError(
      400,
      "Two-factor authentication is not enabled for this account.",
    );
  let ok = false;
  try {
    ok = verifyTotp(decryptSecret(row.totpSecret), code);
  } catch {
    ok = false;
  }
  if (ok) return;
  const hash = hashRecoveryCode(code);
  if (row.recoveryCodeHashes.includes(hash)) {
    await db.admin.update({
      where: { id: adminId },
      data: {
        recoveryCodeHashes: row.recoveryCodeHashes.filter(
          (entry) => entry !== hash,
        ),
      },
    });
    return;
  }
  throw new HttpError(401, "Invalid verification code.");
}

export function GET(req: Request) {
  return respond(async () => {
    const admin = await requireAdminApi(req);
    const row = await db.admin.findUniqueOrThrow({
      where: { id: admin.id },
      select: { totpEnabled: true, recoveryCodeHashes: true },
    });
    return {
      totpEnabled: row.totpEnabled,
      recoveryCodesRemaining: row.recoveryCodeHashes.length,
    };
  });
}

export function POST(req: Request) {
  return respond(async () => {
    const admin = await requireAdminApi(req);
    const ip = clientIp(req);
    const data = securityInput.parse(await json(req));

    if (data.action === "password") {
      await limit("password:" + admin.id, 10, 60);
      const row = await db.admin.findUniqueOrThrow({
        where: { id: admin.id },
      });
      if (!(await checkPassword(data.current, row.passwordHash)))
        throw new HttpError(401, "Current password is incorrect.");
      if (data.next === data.current)
        throw new HttpError(422, "Choose a different password.");
      const passwordHash = await hashPassword(data.next);
      const current = (await cookies()).get("onebite_session")?.value;
      await db.$transaction([
        db.admin.update({ where: { id: admin.id }, data: { passwordHash } }),
        // Revoke every other session; the browser making this request stays
        // signed in.
        db.session.deleteMany({
          where: {
            adminId: admin.id,
            ...(current ? { tokenHash: { not: digest(current) } } : {}),
          },
        }),
      ]);
      await audit(admin.id, "password.changed", "", ip);
      return { ok: true };
    }

    if (data.action === "totp_setup") {
      await limit("totp-setup:" + admin.id, 20, 60);
      const row = await db.admin.findUniqueOrThrow({
        where: { id: admin.id },
        select: { totpEnabled: true, email: true },
      });
      if (row.totpEnabled)
        throw new HttpError(
          409,
          "Two-factor authentication is already enabled.",
        );
      const secret = generateTotpSecret();
      await db.admin.update({
        where: { id: admin.id },
        data: { totpSecret: encryptSecret(secret) },
      });
      const uri = otpauthUri(secret, row.email);
      return {
        secret,
        otpauthUri: uri,
        qr: await QRCode.toDataURL(uri, { width: 220, margin: 1 }),
      };
    }

    if (data.action === "totp_enable") {
      await limit("totp-enable:" + admin.id, 10, 60);
      const row = await db.admin.findUniqueOrThrow({
        where: { id: admin.id },
        select: { totpSecret: true, totpEnabled: true },
      });
      if (row.totpEnabled)
        throw new HttpError(
          409,
          "Two-factor authentication is already enabled.",
        );
      if (!row.totpSecret)
        throw new HttpError(400, "Start two-factor setup first.");
      let ok = false;
      try {
        ok = verifyTotp(decryptSecret(row.totpSecret), data.code);
      } catch {
        ok = false;
      }
      if (!ok) throw new HttpError(401, "That code did not match. Try again.");
      const recoveryCodes = generateRecoveryCodes();
      await db.admin.update({
        where: { id: admin.id },
        data: {
          totpEnabled: true,
          recoveryCodeHashes: recoveryCodes.map(hashRecoveryCode),
        },
      });
      await audit(admin.id, "totp.enabled", "", ip);
      return { ok: true, recoveryCodes };
    }

    const row = await db.admin.findUniqueOrThrow({
      where: { id: admin.id },
      select: {
        passwordHash: true,
        totpSecret: true,
        totpEnabled: true,
        recoveryCodeHashes: true,
      },
    });
    await limit(
      (data.action === "totp_disable" ? "totp-disable:" : "totp-recovery:") +
        admin.id,
      10,
      60,
    );
    if (!(await checkPassword(data.password, row.passwordHash)))
      throw new HttpError(401, "Password is incorrect.");
    await verifySecondFactor(admin.id, row, data.code);

    if (data.action === "totp_disable") {
      await db.admin.update({
        where: { id: admin.id },
        data: { totpSecret: null, totpEnabled: false, recoveryCodeHashes: [] },
      });
      await audit(admin.id, "totp.disabled", "", ip);
      return { ok: true };
    }

    const recoveryCodes = generateRecoveryCodes();
    await db.admin.update({
      where: { id: admin.id },
      data: { recoveryCodeHashes: recoveryCodes.map(hashRecoveryCode) },
    });
    await audit(admin.id, "totp.recovery_regenerated", "", ip);
    return { ok: true, recoveryCodes };
  });
}
