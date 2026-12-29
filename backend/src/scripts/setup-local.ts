import mysql from 'mysql2/promise';
import { randomBytes } from 'node:crypto';
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const root = new URL('../../../', import.meta.url);
const local = new URL('.local/', root);
await mkdir(local, { recursive: true });
const adminFile = new URL('mysql-admin.json', local);
const serverPublicKey = await readFile(new URL('mysql/public_key.pem', local), 'utf8');
let adminPassword = '';
try {
  adminPassword = JSON.parse(await readFile(adminFile, 'utf8')).password;
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
}
let connection: mysql.Connection | undefined;
for (let i = 0; i < 20; i++) {
  try {
    connection = await mysql.createConnection({
      host: '127.0.0.1',
      port: 3307,
      user: 'root',
      password: adminPassword,
      serverPublicKey,
      connectTimeout: 3000,
    });
    break;
  } catch (error) {
    if (i === 19) throw error;
    await new Promise((r) => setTimeout(r, 500));
  }
}
if (!connection) throw new Error('MySQL no disponible.');
try {
  if (!adminPassword) {
    adminPassword = randomBytes(24).toString('hex');
    await writeFile(adminFile, JSON.stringify({ password: adminPassword }, null, 2));
    await connection.query("ALTER USER 'root'@'localhost' IDENTIFIED BY ?", [adminPassword]);
  }
  const envPath = new URL('backend/.env', root);
  let exists = true;
  try {
    await access(envPath);
  } catch {
    exists = false;
  }
  if (!exists) {
    const password = randomBytes(24).toString('hex');
    const adminPass = randomBytes(10).toString('base64url') + '!9';
    const officerPass = randomBytes(10).toString('base64url') + '!7';
    for (const db of ['encuestas_undc', 'encuestas_undc_test'])
      await connection.query(
        `CREATE DATABASE IF NOT EXISTS \`${db}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
      );
    await connection.query(
      "CREATE USER IF NOT EXISTS 'encuestas_app'@'127.0.0.1' IDENTIFIED BY ?",
      [password],
    );
    await connection.query("ALTER USER 'encuestas_app'@'127.0.0.1' IDENTIFIED BY ?", [password]);
    for (const db of ['encuestas_undc', 'encuestas_undc_test'])
      await connection.query(`GRANT ALL PRIVILEGES ON \`${db}\`.* TO 'encuestas_app'@'127.0.0.1'`);
    await writeFile(
      envPath,
      `PORT=4000\nHOST=127.0.0.1\nAPP_ORIGIN=http://localhost:3000\nDB_HOST=127.0.0.1\nDB_PORT=3307\nDB_NAME=encuestas_undc\nDB_USER=encuestas_app\nDB_PASSWORD=${password}\nDB_SERVER_PUBLIC_KEY=../.local/mysql/public_key.pem\nCOOKIE_SECURE=false\nSEED_ADMIN_EMAIL=admin@undc.edu.pe\nSEED_ADMIN_PASSWORD=${adminPass}\nSEED_OFFICER_PASSWORD=${officerPass}\n`,
    );
    await writeFile(
      new URL('access.txt', local),
      `PRUEBA LOCAL - ENCUESTAS UNDC\n\nAdministrador general\nCorreo: admin@undc.edu.pe\nClave: ${adminPass}\n\nResponsable de Recursos Humanos\nCorreo: rrhh@undc.edu.pe\nClave: ${officerPass}\n\nIngreso: http://localhost:3000/login\nEstas credenciales son exclusivas de esta instalacion. No publicar este archivo.\n`,
    );
  }
  const frontendEnv = new URL('frontend/.env.local', root);
  try {
    await access(frontendEnv);
  } catch {
    await writeFile(frontendEnv, 'API_INTERNAL_URL=http://127.0.0.1:4000\n');
  }
  const { migrate } = await import('./migrate.js');
  await migrate();
  const { seed } = await import('./seed.js');
  await seed();
  const { pool } = await import('../db.js');
  await pool.end();
  console.log(
    'Preparación completada. Credenciales locales: ' + fileURLToPath(new URL('access.txt', local)),
  );
} finally {
  await connection.end();
}
