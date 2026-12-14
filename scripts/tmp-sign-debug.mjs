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
const cookie = login.headers.get("set-cookie").split(";")[0];
const bytes = await readFile("scripts/fixtures/banner-test.mp4");
const response = await fetch(origin + "/api/admin/banner-uploads", {
  method: "POST",
  headers: { origin, cookie, "content-type": "application/json" },
  body: JSON.stringify({ mediaType: "video", mime: "video/mp4", bytes: bytes.length }),
});
const signed = await response.json();
console.log("signed", signed);
const form = new FormData();
for (const [key, value] of Object.entries(signed.fields)) form.append(key, value);
form.append("file", new Blob([bytes], { type: "video/mp4" }), "banner-test.mp4");
const upload = await fetch(signed.endpoint, { method: "POST", body: form });
console.log("upload", upload.status, await upload.text());
await fetch(origin + "/api/admin/banner-uploads", {
  method: "DELETE",
  headers: { origin, cookie, "content-type": "application/json" },
  body: JSON.stringify({ id: signed.id }),
});
await fetch(origin + "/api/session", { method: "DELETE", headers: { origin, cookie } });
