import { app } from './app.js';
import { pool } from './db.js';
import { config } from './config.js';
import { migrate } from './scripts/migrate.js';
import { seed } from './scripts/seed.js';
await pool.query('SELECT 1');
if (config.production) {
  await migrate();
  const [admins] = await pool.query("SELECT id FROM users WHERE role='ADMIN' LIMIT 1");
  if (Array.isArray(admins) && !admins.length) await seed();
}
const server = app.listen(config.port, config.host, () =>
  console.log(`API UNDC: http://${config.host}:${config.port}`),
);
async function shutdown() {
  server.close();
  await pool.end();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
