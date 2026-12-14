import { db } from "@/lib/db";
import { limit } from "@/lib/auth";
import { clientIp, respond, verifyOrigin, json } from "@/lib/http";
import { enquiryInput } from "@/lib/validation";

export function POST(req: Request) {
  return respond(async () => {
    verifyOrigin(req);
    const input = enquiryInput.parse(await json(req));
    await limit("enquiry:site", 120, 10);
    await limit("enquiry:" + input.email, 5, 10);
    await limit("enquiry:ip:" + clientIp(req), 30, 10);
    await db.enquiry.create({ data: input });
    return { ok: true };
  }, 201);
}
