import { config } from "dotenv";
config({ path: [".env.local", ".env"], quiet: true });

async function main() {
  const { db } = await import("../lib/db");
  const { cloud } = await import("../lib/cloud");
  let media = await db.media.findFirst({ where: { label: "One Bite logo" } });
  if (!media) {
    const image = await cloud().uploader.upload("public/images/logo.webp", {
      public_id: "onebite/brand/logo",
      overwrite: true,
      resource_type: "image",
    });
    media = await db.media.create({
      data: {
        label: "One Bite logo",
        url: image.secure_url,
        publicId: image.public_id,
      },
    });
  }
  await db.settings.update({
    where: { id: "restaurant" },
    data: { logoId: media.id, footerLogoId: media.id },
  });
  console.log("Logo linked:", media.url);
  await db.$disconnect();
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
