import { config } from "dotenv";
import { readFile } from "node:fs/promises";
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
if (!login.ok) throw new Error("login " + login.status);
const cookie = login.headers.get("set-cookie").split(";")[0];
async function api(path, method, data) {
  const response = await fetch(origin + path, {
    method,
    headers: { origin, cookie, "content-type": "application/json" },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(method + " " + path + " " + JSON.stringify(body));
  return body;
}
async function upload(path, mime) {
  const bytes = await readFile(path);
  const type = mime.startsWith("video/") ? "video" : "image";
  const signed = await api("/api/admin/banner-uploads", "POST", {
    mediaType: type,
    mime,
    bytes: bytes.length,
  });
  const form = new FormData();
  for (const [key, value] of Object.entries(signed.fields)) form.append(key, value);
  form.append("file", new Blob([bytes], { type: mime }), path.split("/").at(-1));
  const response = await fetch(signed.endpoint, { method: "POST", body: form });
  if (!response.ok) throw new Error("upload " + response.status);
  return signed.id;
}
const videoId = await upload("scripts/fixtures/banner-test.mp4", "video/mp4");
const posterId = await upload("public/images/interior.webp", "image/webp");
const banners = await api("/api/admin/banners", "GET");
const first = banners.find((banner) => banner.published);
const tag = "browser-" + Date.now();
const banner = await api("/api/admin/banners", "POST", {
  title: "Cinematic QA reel",
  subtitle: "Play it loud.",
  description: "Temporary video banner used to verify browser playback.",
  slug: tag,
  published: true,
  position: 999,
  mediaType: "video",
  uploadId: videoId,
  posterUploadId: posterId,
  buttonText: "Watch now",
  buttonUrl: "/menu",
  autoplay: true,
  loop: true,
  muted: true,
});
for (let i = 0; i < 10; i++) {
  const list = await api("/api/admin/banners", "GET");
  if (list[0].id === banner.id) break;
  await api("/api/admin/banners/" + banner.id, "PATCH", { move: "up" });
}
console.log(JSON.stringify({ id: banner.id, first: first?.id, slug: tag }));
await fetch(origin + "/api/session", { method: "DELETE", headers: { origin, cookie } });
