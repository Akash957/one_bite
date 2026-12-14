import pg from "pg";
import { v2 as cloudinary } from "cloudinary";
const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
await c.connect();
const t = await c.query('SELECT "publicId", "mediaType" FROM "BannerUpload"');
const url = new URL(process.env.CLOUDINARY_URL);
cloudinary.config({
  cloud_name: url.hostname,
  api_key: decodeURIComponent(url.username),
  api_secret: decodeURIComponent(url.password),
  secure: true,
});
for (const row of t.rows) {
  try {
    await cloudinary.uploader.destroy(row.publicId, {
      resource_type: row.mediaType,
      invalidate: true,
    });
    console.log("destroyed", row.mediaType, row.publicId);
  } catch (error) {
    console.log("destroy failed", row.publicId, error.message);
  }
}
await c.query('DELETE FROM "BannerUpload"');
console.log("cleared upload tickets");
await c.end();
