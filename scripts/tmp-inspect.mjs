import pg from "pg";
const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
await c.connect();
const b = await c.query(`SELECT e.id, e.title, e.subtitle, e.published, e.position,
  b."mediaType", b."mediaUrl", b."posterUrl", b.autoplay, b.loop, b.muted
  FROM "Entry" e LEFT JOIN "Banner" b ON b."entryId" = e.id
  WHERE e.kind = 'banners' ORDER BY e.position`);
console.log(JSON.stringify(b.rows, null, 2));
const t = await c.query('SELECT count(*) FROM "BannerUpload"');
console.log("BannerUpload rows:", t.rows[0].count);
const m = await c.query('SELECT count(*) FROM "Media"');
console.log("Media rows:", m.rows[0].count);
await c.end();
