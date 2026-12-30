import { app } from './app.js';
import { pool } from './db.js';
import { config } from './config.js';
import { migrate } from './scripts/migrate.js';
import { seed } from './scripts/seed.js';
import { z } from 'zod';
await pool.query('SELECT 1');
if (config.production) {
  await migrate();
  const [admins] = await pool.query("SELECT id FROM users WHERE role='ADMIN' LIMIT 1");
  if (Array.isArray(admins) && !admins.length) {
    const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.SEED_ADMIN_PASSWORD ?? '';
    if (
      !z.email().max(190).safeParse(email).success ||
      password.length < 16 ||
      Buffer.byteLength(password) > 72 ||
      password === config.db.password
    )
      throw new Error('Configura un correo válido y una clave inicial única de 16 a 72 bytes.');
    process.env.SEED_ADMIN_EMAIL = email;
    await seed();
  }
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
