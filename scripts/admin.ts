import { config } from "dotenv";
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { z } from "zod";
import { hashPassword } from "../lib/password";
config({ path: [".env.local", ".env", ".env.admin.local"], quiet: true });

async function main() {
  const { db } = await import("../lib/db");
  try {
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(
      new URL(process.env.DATABASE_URL!).hostname,
    );
    let email = process.env.ADMIN_EMAIL;
    let password = process.env.ADMIN_PASSWORD;
    if (!email && !password && local) {
      email = "admin@onebite.local";
      password = randomBytes(24).toString("base64url");
      writeFileSync(
        ".env.admin.local",
        "ADMIN_EMAIL=" + email + "\nADMIN_PASSWORD=" + password + "\n",
        { flag: "wx", mode: 0o600 },
      );
    }
    const credentials = z
      .object({
        email: z.email().transform((v) => v.toLowerCase()),
        password: z.string().min(16).max(128),
      })
      .parse({ email, password });
    const passwordHash = await hashPassword(credentials.password);
    await db.$transaction(async (tx) => {
      const admin = await tx.admin.upsert({
        where: { email: credentials.email },
        create: { email: credentials.email, passwordHash },
        update: { passwordHash },
      });
      await tx.session.deleteMany({ where: { adminId: admin.id } });
    });
    console.log("Administrator account is ready.");
  } finally {
    await db.$disconnect();
  }
}
main().catch(() => {
  console.error(
    "Admin setup failed. Check database access, ADMIN_EMAIL and ADMIN_PASSWORD (16–128 characters).",
  );
  process.exitCode = 1;
});
