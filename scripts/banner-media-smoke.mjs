import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { config } from "dotenv";
import pg from "pg";
import { v2 as cloudinary } from "cloudinary";

config({ path: [".env.local", ".env", ".env.admin.local"], quiet: true });
const origin = "http://localhost:3000";
const tag = "qa-" + randomUUID();
const title = "QA cinematic banner " + tag.slice(-6);
const fixtures = {
  mp4: ["scripts/fixtures/banner-test.mp4", "video/mp4"],
  webm: ["scripts/fixtures/banner-test.webm", "video/webm"],
  image: ["public/images/combo.webp", "image/webp"],
  poster: ["public/images/interior.webp", "image/webp"],
  poster2: ["public/images/pizza.webp", "image/webp"],
};
let cookie = "";
let db;
let createdId = "";
let before = [];
const tickets = [];
const assets = [];
let passed = 0;

function pass(message) {
  passed++;
  console.log("PASS", message);
}
async function api(path, method = "GET", data, expected = 200) {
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
  assert.equal(
    response.status,
    expected,
    method + " " + path + " " + JSON.stringify(body),
  );
  return body;
}
async function upload([path, mime]) {
  const bytes = await readFile(path);
  const mediaType = mime.startsWith("video/") ? "video" : "image";
  const signed = await api(
    "/api/admin/banner-uploads",
    "POST",
    { mediaType, mime, bytes: bytes.length },
    201,
  );
  assert.ok(signed.endpoint.includes("/" + mediaType + "/upload"));
  assert.ok(!("api_secret" in signed.fields));
  tickets.push({ id: signed.id, mediaType });
  const form = new FormData();
  for (const [key, value] of Object.entries(signed.fields))
    form.append(key, value);
  form.append("file", new Blob([bytes], { type: mime }), path.split("/").at(-1));
  const response = await fetch(signed.endpoint, { method: "POST", body: form });
  assert.ok(response.ok, "Cloudinary direct upload returned " + response.status);
  const asset = await response.json();
  assets.push({ publicId: asset.public_id, resourceType: mediaType });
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
async function moveToEdge(id, direction) {
  for (let i = 0; i < 20; i++) {
    const list = await api("/api/admin/banners");
    const index = list.findIndex((banner) => banner.id === id);
    if (index < 0) return;
    if (direction === "up" ? index === 0 : index === list.length - 1) return;
    await api("/api/admin/banners/" + id, "PATCH", { move: direction });
  }
}
async function main() {
  assert.ok(
    process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD,
    "Configure admin credentials for the banner media test.",
  );
  const dbUrl = new URL(process.env.DATABASE_URL);
  assert.ok(
    ["localhost", "127.0.0.1", "[::1]"].includes(dbUrl.hostname) &&
      dbUrl.pathname === "/onebite_db",
    "This test targets the local restaurant database.",
  );
  const cloud = new URL(process.env.CLOUDINARY_URL);
  cloudinary.config({
    cloud_name: cloud.hostname,
    api_key: decodeURIComponent(cloud.username),
    api_secret: decodeURIComponent(cloud.password),
    secure: true,
  });
  db = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();

  const login = await fetch(origin + "/api/session", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify({
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
    }),
  });
  assert.equal(login.status, 200, "Admin sign in");
  cookie = login.headers.get("set-cookie").split(";")[0];
  pass("Signed in");

  before = await api("/api/admin/banners");
  const originalFirst = before.find((banner) => banner.published)?.id;
  assert.ok(originalFirst, "An existing banner is required for ordering checks");

  try {
    await api(
      "/api/admin/banner-uploads",
      "POST",
      { mediaType: "video", mime: "image/png", bytes: 100 },
      422,
    );
    pass("Upload declaration rejects a mismatched media type");

    const video = await upload(fixtures.mp4);
    assert.ok(video.asset.secure_url.includes("/video/upload/"));
    pass("Signed MP4 upload reached Cloudinary");

    const poster = await upload(fixtures.poster);
    const payload = {
      title,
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
    let banner = await api("/api/admin/banners", "POST", payload, 201);
    createdId = banner.id;
    assert.equal(banner.banner.mediaType, "video");
    assert.equal(banner.banner.mediaUrl, video.asset.secure_url);
    assert.equal(banner.banner.publicId, video.asset.public_id);
    assert.equal(banner.banner.posterUrl, poster.asset.secure_url);
    assert.equal(banner.banner.autoplay, true);
    assert.equal(banner.banner.muted, true);
    pass("Video banner persists with poster and playback settings");

    await moveToEdge(createdId, "up");
    banner = await api("/api/admin/banners/" + createdId);
    assert.equal(banner.position, 0);
    pass("Reorder persists and the video banner is first");

    let html = await (await fetch(origin + "/")).text();
    assert.ok(html.includes(title));
    assert.ok(html.includes("hero-video"));
    assert.ok(
      html.includes(
        video.asset.secure_url.replace(
          "/video/upload/",
          "/video/upload/f_auto,q_auto,w_1920,c_limit/",
        ),
      ),
    );
    assert.ok(html.includes("playsInline"));
    assert.ok(html.includes("QA watch"));
    pass("Hero renders the video, derived poster and custom CTA");

    await api("/api/admin/banners/" + createdId, "PATCH", { published: false });
    html = await (await fetch(origin + "/")).text();
    assert.ok(!html.includes(title));
    await api("/api/admin/banners/" + createdId, "PATCH", { published: true });
    pass("Deactivate and activate control hero visibility");

    const webm = await upload(fixtures.webm);
    const poster2 = await upload(fixtures.poster2);
    banner = await api("/api/admin/banners/" + createdId, "PUT", {
      ...payload,
      uploadId: webm.id,
      posterUploadId: poster2.id,
      mediaType: "video",
    });
    assert.equal(banner.banner.mediaUrl, webm.asset.secure_url);
    assert.equal(banner.banner.posterUrl, poster2.asset.secure_url);
    assert.ok(await absent(video.asset.public_id, "video"));
    assert.ok(await absent(poster.asset.public_id, "image"));
    pass("WebM replacement removes the previous video and poster");

    const image = await upload(fixtures.image);
    banner = await api("/api/admin/banners/" + createdId, "PUT", {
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
    pass("Image replacement clears the poster and removes the old video");

    await moveToEdge(createdId, "up");
    html = await (await fetch(origin + "/")).text();
    assert.ok(
      html.includes(
        image.asset.secure_url.replace(
          "/image/upload/",
          "/image/upload/f_auto,q_auto,c_limit,w_1600/",
        ),
      ),
    );
    pass("Hero renders the replacement image");

    const orphan = await upload(fixtures.image);
    await api("/api/admin/banner-uploads", "DELETE", { id: orphan.id });
    assert.ok(await absent(orphan.asset.public_id, "image"));
    pass("Abandoned upload is removed from Cloudinary");

    await moveToEdge(createdId, "down");
    await api("/api/admin/banners/" + createdId, "DELETE");
    createdId = "";
    assert.ok(await absent(image.asset.public_id, "image"));
    pass("Delete removes the banner media");

    const after = await api("/api/admin/banners");
    assert.equal(after.length, before.length);
    const positions = new Map(before.map((row) => [row.id, row.position]));
    for (const row of after)
      assert.equal(row.position, positions.get(row.id), "Banner order is restored");
    pass("Existing banners and display order are preserved");
  } finally {
    if (createdId) {
      await moveToEdge(createdId, "down").catch(() => {});
      await api("/api/admin/banners/" + createdId, "DELETE").catch(() => {});
    }
    if (db && before.length) {
      for (const row of before)
        await db
          .query('UPDATE "Entry" SET position = $1 WHERE id = $2', [
            row.position,
            row.id,
          ])
          .catch(() => {});
    }
    for (const ticket of tickets)
      await fetch(origin + "/api/admin/banner-uploads", {
        method: "DELETE",
        headers: { origin, "content-type": "application/json", cookie },
        body: JSON.stringify({ id: ticket.id }),
      }).catch(() => {});
    // Failures may leave a consumed upload attached to a deleted banner.
    for (const asset of assets)
      await cloudinary.uploader
        .destroy(asset.publicId, {
          resource_type: asset.resourceType,
          invalidate: true,
        })
        .catch(() => {});
    if (db) await db.end().catch(() => {});
    if (cookie) await api("/api/session", "DELETE").catch(() => {});
  }
  console.log(passed + " banner media integration groups passed.");
}
main().catch((error) => {
  console.error(
    error instanceof assert.AssertionError
      ? error.message
      : "Banner media verification failed: " + error.name,
  );
  process.exitCode = 1;
});
