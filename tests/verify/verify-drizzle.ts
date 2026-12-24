require('dotenv').config();
const { sql } = require('drizzle-orm');
const { db, pool } = require('../../src/db');

(async () => {
  const ping = await db.execute(sql`SELECT 1 AS ok`);
  console.log('DRIZZLE_PING:', ping.rows[0]);
  const tenants = await db.execute(sql`SELECT count(*)::int AS cnt FROM "tenants"`);
  console.log('TENANTS_COUNT:', tenants.rows[0]);
  await pool.end();
})();
