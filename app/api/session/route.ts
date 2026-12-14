import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import {
  createLoginChallenge,
  currentAdmin,
  login,
  logout,
  limit,
} from "@/lib/auth";
import {
  checkPassword,
  dummyPasswordHash,
  hashPassword,
  needsRehash,
} from "@/lib/password";
import { clientIp, respond, verifyOrigin, json, HttpError } from "@/lib/http";
import { loginInput } from "@/lib/validation";

export function POST(req: Request) {
  return respond(async () => {
    verifyOrigin(req);
    const ip = clientIp(req);
    const data = loginInput.parse(await json(req));
    await limit("login:site", 180, 15);
    await limit("login:" + data.email, 12, 15);
    await limit("login:ip:" + ip, 30, 15);
    const admin = await db.admin.findUnique({ where: { email: data.email } });
    const valid = await checkPassword(
      data.password,
      admin?.passwordHash ?? dummyPasswordHash,
    );
    if (!valid || !admin) {
      await audit(null, "login.failed", data.email, ip);
      throw new HttpError(401, "Email or password is incorrect.");
    }
    if (needsRehash(admin.passwordHash))
      await db.admin.update({
        where: { id: admin.id },
        data: { passwordHash: await hashPassword(data.password) },
      });
    if (admin.totpEnabled) {
      await createLoginChallenge(admin.id);
      await audit(admin.id, "login.totp_required", "", ip);
      return { ok: true, totpRequired: true };
    }
    await login(admin.id);
    await audit(admin.id, "login.success", "", ip);
    return { ok: true };
  });
}
export function DELETE(req: Request) {
  return respond(async () => {
    verifyOrigin(req);
    const admin = await currentAdmin();
    await logout();
    if (admin) await audit(admin.id, "logout", "", clientIp(req));
    return { ok: true };
  });
}
