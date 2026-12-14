import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { config } from "dotenv";
import { v2 as cloudinary } from "cloudinary";

config({ path: [".env.local", ".env", ".env.admin.local"], quiet: true });
const origin = "http://localhost:3000";
const tag = "qa-" + randomUUID();
let cookie = "";
function pass(message) {
  console.log("PASS", message);
}
async function call(path, method = "GET", data, expected = 200) {
  const response = await fetch(origin + path, {
    method,
    redirect: "manual",
    headers: {
      origin,
      "content-type": "application/json",
      ...(cookie ? { cookie } : {}),
    },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const body = await response.json().catch(() => ({}));
  assert.equal(response.status, expected, method + " " + path + " " + JSON.stringify(body));
  return body;
}
async function upload(path, mime) {
  const bytes = await readFile(path);
  const type = mime.startsWith("video/") ? "video" : "image";
  const signed = await call("/api/admin/banner-uploads", "POST", {
    mediaType: type,
    mime,
    bytes: bytes.length,
  }, 201);
  assert.ok(signed.endpoint.includes("/" + type + "/upload"));
  assert.ok(!("api_secret" in signed.fields));
  const form = new FormData();
  for (const [key, value] of Object.entries(signed.fields)) form.append(key, value);
  form.append("file", new Blob([bytes], { type: mime }), path.split(/[\\/]/).pop());
  const response = await fetch(signed.endpoint, { method: "POST", body: form });
  assert.ok(response.ok, "Cloudinary direct upload " + response.status);
  const asset = await response.json();
  return { id: signed.id, asset };
}
async function absent(publicId, resourceType = "image") {
  try {
    await cloudinary.api.resource(publicId, { resource_type: resourceType });
    return false;
  } catch (error) {
    return (error.error?.http_code ?? error.http_code) === 404;
  }
}
async function main() {
  const cloud = new URL(process.env.CLOUDINARY_URL);
  cloudinary.config({
    cloud_name: cloud.hostname,
    api_key: decodeURIComponent(cloud.username),
    api_secret: decodeURIComponent(cloud.password),
    secure: true,
  });
  const login = await fetch(origin + "/api/session", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify({
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
    }),
  });
  assert.equal(login.status, 200);
  cookie = login.headers.get("set-cookie").split(";")[0];
  pass("Signed in");

  const before = await call("/api/admin/banners");
  const originalPositions = new Map(before.map((b) => [b.id, b.position]));

  // Reject a mismatched declaration.
  await call("/api/admin/banner-uploads", "POST", {
    mediaType: "video",
    mime: "image/png",
    bytes: 100,
  }, 422);
  pass("Upload declaration validates media type");

  const video = await upload(
    "C:/Users/kumar/AppData/Local/Temp/opencode/onebite-media-test/flower.mp4",
    "video/mp4",
  );
  assert.ok(video.asset.secure_url.includes("/video/upload/"));
  pass("MP4 signed direct upload reached Cloudinary");

  const poster = await upload("public/images/interior.webp", "image/webp");
  const payload = {
    title: "QA cinematic banner",
    subtitle: "QA subtitle",
    description: "Temporary cinematic banner for the local media test.",
    slug: tag,
    published: true,
    position: 999,
    mediaType: "video",
    uploadId: video.id,
    posterUploadId: poster.id,
    buttonText: "QA watch",
    buttonUrl: "/menu",
    autoplay: true,
    loop: true,
    muted: true,
  };
  let banner = await call("/api/admin/banners", "POST", payload, 201);
  assert.equal(banner.banner.mediaType, "video");
  assert.equal(banner.banner.mediaUrl, video.asset.secure_url);
  assert.equal(banner.banner.publicId, video.asset.public_id);
  assert.equal(banner.banner.posterUrl, poster.asset.secure_url);
  assert.equal(banner.banner.posterPublicId, poster.asset.public_id);
  assert.equal(banner.banner.autoplay, true);
  assert.equal(banner.banner.muted, true);
  pass("Video banner persisted with poster and playback settings");

  for (let i = 0; i < 10; i++) {
    const list = await call("/api/admin/banners");
    if (list[0].id === banner.id) break;
    await call("/api/admin/banners/" + banner.id, "PATCH", { move: "up" });
  }
  banner = await call("/api/admin/banners/" + banner.id);
  assert.equal(banner.position, 0);
  assert.equal(banner.banner.mediaType, "video");
  pass("Reorder persisted and video banner is first");

  let html = await (await fetch(origin + "/")).text();
  assert.ok(html.includes("QA cinematic banner"));
  assert.ok(html.includes("hero-video"));
  assert.ok(html.includes(video.asset.secure_url.replace("/video/upload/", "/video/upload/f_auto,q_auto,w_1920,c_limit/")));
  assert.ok(html.includes("playsInline"));
  assert.ok(html.includes("QA watch"));
  pass("Cinematic hero renders video, poster and CTA");

  await call("/api/admin/banners/" + banner.id, "PATCH", { published: false });
  html = await (await fetch(origin + "/")).text();
  assert.ok(!html.includes("QA cinematic banner"));
  await call("/api/admin/banners/" + banner.id, "PATCH", { published: true });
  pass("Deactivate and activate control hero visibility");

  const webm = await upload(
    "C:/Users/kumar/AppData/Local/Temp/opencode/onebite-media-test/flower.webm",
    "video/webm",
  );
  const poster2 = await upload("public/images/pizza.webp", "image/webp");
  banner = await call("/api/admin/banners/" + banner.id, "PUT", {
    ...payload,
    uploadId: webm.id,
    posterUploadId: poster2.id,
    mediaType: "video",
  });
  assert.equal(banner.banner.mediaUrl, webm.asset.secure_url);
  assert.equal(banner.banner.posterUrl, poster2.asset.secure_url);
  assert.ok(await absent(video.asset.public_id, "video"));
  assert.ok(await absent(poster.asset.public_id, "image"));
  pass("WebM replacement deletes the previous video and poster");

  const image = await upload("public/images/combo.webp", "image/webp");
  banner = await call("/api/admin/banners/" + banner.id, "PUT", {
    ...payload,
    uploadId: image.id,
    mediaType: "image",
    posterUploadId: undefined,
    clearPoster: true,
  });
  assert.equal(banner.banner.mediaType, "image");
  assert.equal(banner.banner.mediaUrl, image.asset.secure_url);
  assert.equal(banner.banner.posterUrl, null);
  assert.ok(await absent(webm.asset.public_id, "video"));
  assert.ok(await absent(poster2.asset.public_id, "image"));
  pass("Image replacement clears media type, poster and old video");

  for (let i = 0; i < 10; i++) {
    const list = await call("/api/admin/banners");
    if (list[0].id === banner.id) break;
    await call("/api/admin/banners/" + banner.id, "PATCH", { move: "up" });
  }
  html = await (await fetch(origin + "/")).text();
  assert.ok(html.includes(image.asset.secure_url.replace("/image/upload/", "/image/upload/f_auto,q_auto,c_limit,w_1600/")));
  pass("Hero renders the replacement image");

  const orphan = await upload("public/images/combo.webp", "image/webp");
  await call("/api/admin/banner-uploads", "DELETE", { id: orphan.id });
  assert.ok(await absent(orphan.asset.public_id, "image"));
  pass("Abandoned upload is removed from Cloudinary");

  for (let i = 0; i < 10; i++) {
    const list = await call("/api/admin/banners");
    if (list.at(-1).id === banner.id) break;
    await call("/api/admin/banners/" + banner.id, "PATCH", { move: "down" });
  }
  await call("/api/admin/banners/" + banner.id, "DELETE");
  assert.ok(await absent(image.asset.public_id, "image"));
  await call("/api/admin/banners/" + banner.id, "GET", undefined, 404);
  const after = await call("/api/admin/banners");
  assert.equal(after.length, before.length);
  for (const existing of after) {
    if (originalPositions.has(existing.id))
      assert.equal(existing.position, originalPositions.get(existing.id));
  }
  pass("Delete removes media and restores original banner order");
  await call("/api/session", "DELETE");
  console.log("All banner media checks passed.");
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
