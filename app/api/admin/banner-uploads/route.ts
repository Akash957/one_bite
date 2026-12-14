import { z } from "zod";
import { limit, requireAdminApi } from "@/lib/auth";
import { respond, json } from "@/lib/http";
import { signBannerUpload, abandonUpload, sweepBannerUploads } from "@/lib/banner-uploads";

export function POST(req: Request) {
  return respond(async () => {
    const admin = await requireAdminApi(req);
    await limit("banner-upload:" + admin.id, 120, 60);
    const data = await json(req);
    await sweepBannerUploads();
    return signBannerUpload(admin.id, data);
  }, 201);
}
export function DELETE(req: Request) {
  return respond(async () => {
    const admin = await requireAdminApi(req);
    const { id } = z.object({ id: z.uuid() }).strict().parse(await json(req));
    await abandonUpload(id, admin.id);
    return { ok: true };
  });
}
