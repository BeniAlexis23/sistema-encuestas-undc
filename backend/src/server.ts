import { app } from './app.js';
import { pool } from './db.js';
import { config } from './config.js';
await pool.query('SELECT 1');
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
