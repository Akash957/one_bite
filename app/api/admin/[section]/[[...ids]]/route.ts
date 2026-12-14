import { limit, requireAdminApi } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { isKind, isSection } from "@/lib/catalog";
import { withMedia, order, settings } from "@/lib/content";
import { clientIp, json, HttpError, respond } from "@/lib/http";
import { saveMedia, deleteMedia, cleanMedia } from "@/lib/media";
import { entryInput, inboxInput, settingsInput } from "@/lib/validation";
import { listBanners,withBanner,saveBanner,deleteBanner,changeBanner } from "@/lib/banners";

type Context = { params: Promise<{ section: string; ids?: string[] }> };
async function handle(req: Request, ctx: Context) {
  return respond(
    async () => {
      const action = req.method;
      const admin = await requireAdminApi(req);
      const ip = clientIp(req);
      const { section, ids = [] } = await ctx.params;
      if (!isSection(section) || ids.length > 1)
        throw new HttpError(404, "Page not found.");
      const id = ids[0];
      if(section==="banners"){
        if(action==="GET") return id ? db.entry.findUniqueOrThrow({where:{id,kind:"banners"},include:withBanner}) : listBanners();
        if(action==="POST"&&!id || action==="PUT"&&id){ const saved=await saveBanner(id,admin.id,await json(req)); await audit(admin.id, id ? "banner.updated" : "banner.created", saved.id, ip); return saved; }
        if(action==="DELETE"&&id){ const done=await deleteBanner(id); await audit(admin.id, "banner.deleted", id, ip); return done; }
        if(action==="PATCH"&&id){ const done=await changeBanner(id,await json(req)); await audit(admin.id, "banner.changed", id, ip); return done; }
        throw new HttpError(405,"Invalid banner operation.");
      }
      if(action==="PATCH") throw new HttpError(405,"Invalid operation.");
      if (section === "settings") {
        if (id) throw new HttpError(404, "Settings not found.");
        if (action === "GET") return settings();
        if (action === "PUT") {
          const saved = await db.settings.update({
            where: { id: "restaurant" },
            data: settingsInput.parse(await json(req)),
          });
          await audit(admin.id, "settings.updated", "", ip);
          return saved;
        }
        throw new HttpError(405, "Use the settings editor.");
      }
      if (
        (action === "POST" && id) ||
        (["PUT", "DELETE"].includes(action) && !id)
      )
        throw new HttpError(405, "Invalid record operation.");
      if (section === "media") {
        if (action === "GET")
          return id
            ? db.media.findUniqueOrThrow({ where: { id } })
            : db.media.findMany({ orderBy: { createdAt: "desc" } });
        if (action === "DELETE") {
          await deleteMedia(id);
          await audit(admin.id, "media.deleted", id, ip);
          return { ok: true };
        }
        await limit("media:" + admin.id, 60, 10);
        await cleanMedia();
        const saved = await saveMedia(req, id);
        await audit(
          admin.id,
          id ? "media.replaced" : "media.uploaded",
          saved.id,
          ip,
        );
        return saved;
      }
      if (section === "enquiries") {
        if (action === "GET")
          return id
            ? db.enquiry.findUniqueOrThrow({ where: { id } })
            : db.enquiry.findMany({ orderBy: { createdAt: "desc" } });
        if (action === "DELETE") {
          await db.enquiry.delete({ where: { id } });
          return { ok: true };
        }
        const data = inboxInput.parse(await json(req));
        return id
          ? db.enquiry.update({ where: { id }, data })
          : db.enquiry.create({ data });
      }
      if (!isKind(section)) throw new HttpError(404, "Unknown collection.");
      const where = { id, kind: section };
      if (action === "GET")
        return id
          ? db.entry.findUniqueOrThrow({ where, include: withMedia })
          : db.entry.findMany({
              where: { kind: section },
              include: withMedia,
              orderBy: [...order],
            });
      if (action === "DELETE") {
        await db.entry.delete({ where });
        await audit(admin.id, "entry.deleted", section + ":" + id, ip);
        return { ok: true };
      }
      const data = entryInput(section).parse(await json(req));
      if (
        data.categoryId &&
        !(await db.entry.findUnique({
          where: { id: data.categoryId, kind: "categories" },
        }))
      )
        throw new HttpError(422, "Choose an existing category.");
      const saved = id
        ? await db.entry.update({ where, data, include: withMedia })
        : await db.entry.create({
            data: { ...data, kind: section },
            include: withMedia,
          });
      await audit(
        admin.id,
        id ? "entry.updated" : "entry.created",
        section + ":" + saved.id,
        ip,
      );
      return saved;
    },
    req.method === "POST" ? 201 : 200,
  );
}
export { handle as POST, handle as PUT, handle as DELETE, handle as GET, handle as PATCH };
