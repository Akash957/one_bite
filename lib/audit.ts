import { db } from "./db";

// Persistent security audit log. Never pass passwords, session tokens,
// verification codes, or API secrets as detail.
export async function audit(
  adminId: string | null,
  action: string,
  detail = "",
  ip = "",
) {
  try {
    await db.auditLog.create({
      data: {
        adminId,
        action,
        detail: detail.slice(0, 500),
        ip: ip.slice(0, 64),
      },
    });
  } catch {
    // Audit logging must never break the request flow.
  }
}
