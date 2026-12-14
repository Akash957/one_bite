import pg from "pg";
import { v2 as cloudinary } from "cloudinary";
const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
await c.connect();
const t = await c.query('SELECT * FROM "BannerUpload" ORDER BY "expiresAt" DESC LIMIT 5');
console.log("tickets", t.rows);
const url = new URL(process.env.CLOUDINARY_URL);
cloudinary.config({
  cloud_name: url.hostname,
  api_key: decodeURIComponent(url.username),
  api_secret: decodeURIComponent(url.password),
  secure: true,
});
for (const row of t.rows) {
  try {
    const asset = await cloudinary.api.resource(row.publicId, {
      resource_type: row.mediaType,
      type: "upload",
    });
    console.log("asset", row.publicId, {
      resource_type: asset.resource_type,
      type: asset.type,
      format: asset.format,
      bytes: asset.bytes,
      width: asset.width,
      height: asset.height,
      duration: asset.duration,
      secure_url: asset.secure_url,
    });
  } catch (error) {
    console.log("asset error", row.publicId, error.message);
  }
}
await c.end();
