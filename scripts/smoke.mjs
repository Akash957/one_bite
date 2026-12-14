import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { config } from "dotenv";
import { v2 as cloudinary } from "cloudinary";

config({ path: [".env.local", ".env", ".env.admin.local"], quiet: true });
const origin = "http://localhost:3000";
const tag = "qa-" + randomUUID();
const cleanup = [];
let cookie = "";
let groups = 0;
function pass(message) {
  groups++;
  console.log("PASS", message);
}
async function call(
  path,
  method = "GET",
  data,
  expected = 200,
  authenticated = true,
) {
  const binary = Buffer.isBuffer(data);
  const response = await fetch(origin + path, {
    method,
    redirect: "manual",
    headers: {
      origin,
      "content-type": binary ? "image/webp" : "application/json",
      ...(authenticated && cookie ? { cookie } : {}),
    },
    body: binary ? data : data === undefined ? undefined : JSON.stringify(data),
  });
  assert.equal(response.status, expected, method + " " + path);
  return { response, body: await response.json() };
}
async function create(kind, data) {
  const { body } = await call("/api/admin/" + kind, "POST", data, 201);
  const path = "/api/admin/" + kind + "/" + body.id;
  cleanup.unshift(path);
  return { body, path };
}
async function remove(path) {
  await call(path, "DELETE");
  cleanup.splice(cleanup.indexOf(path), 1);
}
async function absentAsset(id) {
  try {
    await cloudinary.api.resource(id);
    assert.fail("Deleted image is still accessible through the provider API");
  } catch (e) {
    assert.equal(
      e.error?.http_code ?? e.http_code,
      404,
      "Provider should confirm image removal",
    );
  }
}
async function main() {
  assert.ok(
    process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD,
    "Configure admin credentials for the local smoke test.",
  );
  const dbUrl = new URL(process.env.DATABASE_URL);
  assert.ok(
    ["localhost", "127.0.0.1", "[::1]"].includes(dbUrl.hostname) &&
      dbUrl.pathname === "/onebite_db",
    "This test targets the local restaurant database.",
  );
  // Load credentials once at runtime, including when this module was imported before dotenv ran.
  const cloud = new URL(process.env.CLOUDINARY_URL);
  cloudinary.config({
    cloud_name: cloud.hostname,
    api_key: decodeURIComponent(cloud.username),
    api_secret: decodeURIComponent(cloud.password),
    secure: true,
  });
  for (const page of [
    "/",
    "/menu",
    "/about",
    "/offers",
    "/gallery",
    "/contact",
    "/admin/login",
  ]) {
    assert.equal((await fetch(origin + page)).status, 200, page);
  }
  pass("Public pages render");
  await call("/api/admin/dishes", "GET", undefined, 401, false);
  await call("/api/admin/dishes", "POST", {}, 401, false);
  pass("Private API requires a session");
  const sign = await call("/api/session", "POST", {
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  });
  const token = sign.response.headers.get("set-cookie");
  assert.ok(token?.includes("HttpOnly") && token.includes("SameSite=lax"));
  cookie = token.split(";")[0];
  pass("Authenticated login and session cookie");
  try {
    const media = (await call("/api/admin/media")).body;
    const base = {
      title: "QA menu record",
      slug: tag,
      published: false,
      sample: true,
    };
    const category = await create("categories", base);
    const dish = await create("dishes", {
      ...base,
      categoryId: category.body.id,
      price: 12345,
      mediaId: media[0].id,
    });
    await call(category.path, "DELETE", undefined, 409);
    assert.equal((await call(dish.path)).body.price, 12345);
    await call(dish.path, "PUT", {
      ...base,
      categoryId: category.body.id,
      price: 9900,
      published: true,
    });
    assert.equal((await call(dish.path)).body.price, 9900);
    await call(category.path, "PUT", { ...base, published: true });
    let html = await (await fetch(origin + "/menu/" + tag)).text();
    assert.ok(
      html.includes("QA menu record") && html.includes("Sample menu price"),
    );
    await call(category.path, "PUT", { ...base, published: false });
    html = await (await fetch(origin + "/menu/" + tag)).text();
    assert.ok(
      !html.includes("Sample menu price"),
      "Unpublished categories must hide their dishes",
    );
    await call(
      "/api/admin/dishes",
      "POST",
      { ...base, categoryId: category.body.id, price: -1 },
      422,
    );
    pass(
      "Category and dish CRUD, price validation, publication and relation checks",
    );
    for (const kind of ["banners", "offers", "gallery", "testimonials"]) {
      const payload = {
        ...base,
        mediaId: media[0].id,
        description: "Temporary content for the local smoke test.",
      };
      const item = await create(kind, payload);
      await call(item.path, "PUT", { ...payload, title: "Updated QA record" });
      assert.equal((await call(item.path)).body.title, "Updated QA record");
      await remove(item.path);
      await call(item.path, "GET", undefined, 404);
    }
    pass("Banner, offer, gallery and testimonial CRUD");
    await call(
      "/api/enquiries",
      "POST",
      { name: "QA", email: "invalid", message: "Short" },
      422,
      false,
    );
    const contact = {
      name: "QA visitor",
      email: tag + "@example.invalid",
      message: "Local integration verification.",
    };
    await call("/api/enquiries", "POST", contact, 201, false);
    const msg = (await call("/api/admin/enquiries")).body.find(
      (m) => m.email === contact.email,
    );
    assert.ok(msg);
    const msgPath = "/api/admin/enquiries/" + msg.id;
    cleanup.unshift(msgPath);
    await call(msgPath, "PUT", { ...contact, status: "Closed" });
    assert.equal((await call(msgPath)).body.status, "Closed");
    await remove(msgPath);
    pass(
      "Public enquiries reach the admin inbox and can be updated and deleted",
    );
    const settings = (await call("/api/admin/settings")).body;
    const editable = Object.fromEntries(
      Object.entries(settings).filter(
        ([key]) => !["id", "updatedAt", "logo", "footerLogo"].includes(key),
      ),
    );
    await call("/api/admin/settings", "PUT", editable);
    assert.equal(
      (await call("/api/admin/settings")).body.seoTitle,
      settings.seoTitle,
    );
    const foreign = await fetch(origin + "/api/admin/settings", {
      method: "PUT",
      headers: {
        origin: "https://example.invalid",
        cookie,
        "content-type": "application/json",
      },
      body: JSON.stringify(editable),
    });
    assert.equal(foreign.status, 403);
    pass("Settings and same-origin protection");
    const file = await readFile("public/images/combo.webp");
    let upload = (
      await call("/api/admin/media?label=" + tag, "POST", file, 201)
    ).body;
    const filePath = "/api/admin/media/" + upload.id;
    cleanup.unshift(filePath);
    const first = upload.publicId;
    assert.ok(first.startsWith("onebite/uploads/"));
    const assetRef = await create("gallery", { ...base, mediaId: upload.id });
    await call(filePath, "DELETE", undefined, 409);
    upload = (
      await call(filePath + "?label=" + tag + "-replacement", "PUT", file)
    ).body;
    assert.notEqual(upload.publicId, first);
    assert.equal((await call(assetRef.path)).body.media.url, upload.url);
    await absentAsset(first);
    await remove(assetRef.path);
    await remove(filePath);
    await absentAsset(upload.publicId);
    pass(
      "Cloudinary upload, referenced-image protection, replacement and provider-confirmed deletion",
    );
    await remove(dish.path);
    await remove(category.path);
  } finally {
    for (const path of cleanup) {
      await call(path, "DELETE").catch(() =>
        console.error("Temporary record needs cleanup:", path),
      );
    }
    await call("/api/session", "DELETE");
    await call("/api/admin/media", "GET", undefined, 401);
  }
  pass("Logout revokes the session");
  console.log(groups + " integration groups passed.");
}
main().catch((err) => {
  console.error(
    err instanceof assert.AssertionError
      ? err.message
      : "Integration verification failed: " + err.name,
  );
  process.exitCode = 1;
});
