import { audit } from "@/lib/audit";
import { completeLoginChallenge, login, limit } from "@/lib/auth";
import { clientIp, json, respond, verifyOrigin } from "@/lib/http";
import { totpCodeInput } from "@/lib/validation";

// Second step of administrator sign-in: verifies the authenticator-app code
// (or a one-time recovery code) against the short-lived challenge cookie set
// by POST /api/session, then issues the real session.
export function POST(req: Request) {
  return respond(async () => {
    verifyOrigin(req);
    const ip = clientIp(req);
    await limit("totp:ip:" + ip, 30, 15);
    const { code } = totpCodeInput.parse(await json(req));
    const adminId = await completeLoginChallenge(code, ip);
    await login(adminId);
    await audit(adminId, "login.success", "", ip);
    return { ok: true };
  });
}
