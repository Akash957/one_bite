import { config } from "dotenv";
import { v2 as cloudinary } from "cloudinary";
config({ path: [".env.local", ".env", ".env.admin.local"], quiet: true });
const origin = "http://localhost:3000";
const login = await fetch(origin + "/api/session", {
  method: "POST",
  headers: { origin, "content-type": "application/json" },
  body: JSON.stringify({
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  }),
});
const cookie = login.headers.get("set-cookie").split(";")[0];
async function call(path, method = "GET", data) {
  const response = await fetch(origin + path, {
    method,
    headers: {
      origin,
      "content-type": "application/json",
      cookie,
    },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  return response.json().catch(() => ({}));
}
const cloud = new URL(process.env.CLOUDINARY_URL);
cloudinary.config({
  cloud_name: cloud.hostname,
  api_key: decodeURIComponent(cloud.username),
  api_secret: decodeURIComponent(cloud.password),
  secure: true,
});
const banners = await call("/api/admin/banners");
for (const banner of banners.filter((b) => b.title.startsWith("QA "))) {
  const publicId = banner.banner?.publicId;
  const mediaType = banner.banner?.mediaType ?? "image";
  for (let i = 0; i < 20; i++) {
    const list = await call("/api/admin/banners");
    if (list.at(-1)?.id === banner.id) break;
    await call("/api/admin/banners/" + banner.id, "PATCH", { move: "down" });
  }
  await call("/api/admin/banners/" + banner.id, "DELETE");
  console.log("deleted", banner.title, publicId);
  if (publicId) {
    try {
      await cloudinary.api.resource(publicId, { resource_type: mediaType });
      console.log("ASSET STILL EXISTS", publicId);
    } catch (error) {
      console.log("asset gone", (error.error?.http_code ?? error.http_code) === 404);
    }
  }
}
await call("/api/session", "DELETE");
