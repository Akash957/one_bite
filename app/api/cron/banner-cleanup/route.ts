import { timingSafeEqual } from "node:crypto";
import { sweepBannerUploads } from "@/lib/banner-uploads";
import { HttpError, respond } from "@/lib/http";

// Vercel Cron sends Authorization: Bearer <CRON_SECRET>. Render cron jobs can
// send the same header, keeping expired upload tickets and orphaned media tidy.
export function GET(req: Request) {
  return respond(async () => {
    const secret = process.env.CRON_SECRET;
    const presented = Buffer.from(req.headers.get("authorization") ?? "");
    const expected = Buffer.from(secret ? "Bearer " + secret : "");
    if (
      !secret ||
      presented.length !== expected.length ||
      !timingSafeEqual(presented, expected)
    )
      throw new HttpError(401, "Unauthorized.");
    await sweepBannerUploads();
    return { ok: true };
  });
}
