import pg from "pg";
const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
await c.connect();
const r = await c.query('DELETE FROM "Attempt"');
console.log("cleared", r.rowCount, "attempts");
await c.end();
