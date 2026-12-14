import sharp from "sharp";
import { db } from "./db";
import { cloud, uploadImage } from "./cloud";
import { HttpError, readBytes } from "./http";
import { mediaLabel } from "./validation";

export async function cleanMedia() {
  const pending = await db.mediaCleanup.findMany({
    take: 25,
    orderBy: { createdAt: "asc" },
  });
  for (const { publicId, resourceType } of pending) {
    try {
      const result = await cloud().uploader.destroy(publicId, {
        resource_type: resourceType,
        invalidate: true,
      });
      if (["ok", "not found"].includes(result.result))
        await db.mediaCleanup.deleteMany({ where: { publicId } });
    } catch {
      console.error("Cloudinary cleanup pending");
    }
  }
}
export async function saveMedia(req: Request, id?: string) {
  const label = mediaLabel.parse(new URL(req.url).searchParams.get("label"));
  const original = id
    ? await db.media.findUniqueOrThrow({ where: { id } })
    : null;
  const buffer = await readBytes(req, 4 * 1024 * 1024);
  let normalized: Buffer;
  try {
    const image = sharp(buffer, {
      limitInputPixels: 32000000,
      failOn: "warning",
    });
    const info = await image.metadata();
    if (!["jpeg", "png", "webp"].includes(info.format ?? ""))
      throw new Error();
    normalized = await image
      .rotate()
      .resize({
        width: 2200,
        height: 2200,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 86 })
      .toBuffer();
  } catch {
    throw new HttpError(
      422,
      "Choose a valid JPG, PNG or WebP image under 4 MB.",
    );
  }
  let uploaded;
  try {
    uploaded = await uploadImage(normalized);
  } catch {
    throw new HttpError(
      502,
      "Cloudinary could not accept the image. Check the provider configuration and retry.",
    );
  }
  try {
    const media = await db.$transaction(async (tx) => {
      if (!original) return tx.media.create({ data: { label, ...uploaded } });
      const changed = await tx.media.updateMany({
        where: { id, url: original.url },
        data: { label, ...uploaded },
      });
      if (!changed.count)
        throw new HttpError(409, "This image changed. Refresh and retry.");
      await tx.banner.updateMany({where:{entry:{mediaId:id}},data:{publicId:uploaded.publicId,mediaUrl:uploaded.url}});
      if (original.publicId)
        await tx.mediaCleanup.create({ data: { publicId: original.publicId } });
      return tx.media.findUniqueOrThrow({ where: { id } });
    });
    await cleanMedia();
    return media;
  } catch (error) {
    if (
      !(await db.media.findUnique({ where: { publicId: uploaded.publicId } }))
    ) {
      await db.mediaCleanup.upsert({
        where: { publicId: uploaded.publicId },
        create: { publicId: uploaded.publicId },
        update: {},
      });
      await cleanMedia();
    }
    throw error;
  }
}
export async function deleteMedia(id: string) {
  await db.$transaction(async (tx) => {
    const media = await tx.media.delete({ where: { id } });
    if (media.publicId)
      await tx.mediaCleanup.create({ data: { publicId: media.publicId } });
  });
  await cleanMedia();
}
