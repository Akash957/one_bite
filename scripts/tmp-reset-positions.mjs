import pg from "pg";
const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
await c.connect();
const r = await c.query(
  'SELECT id, title FROM "Entry" WHERE kind = \'banners\' ORDER BY position, title, id',
);
for (let i = 0; i < r.rows.length; i++) {
  await c.query('UPDATE "Entry" SET position = $1 WHERE id = $2', [i, r.rows[i].id]);
  console.log(r.rows[i].title, "->", i);
}
await c.end();
