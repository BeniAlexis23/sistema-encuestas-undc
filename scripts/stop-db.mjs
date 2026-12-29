import mysql from 'mysql2/promise';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
const local = new URL('../.local/', import.meta.url);
const { password } = JSON.parse(await readFile(new URL('mysql-admin.json', local), 'utf8'));
const serverPublicKey = await readFile(new URL('mysql/public_key.pem', local), 'utf8');
const connection = await mysql.createConnection({
  host: '127.0.0.1',
  port: 3307,
  user: 'root',
  password,
  serverPublicKey,
  connectTimeout: 3000,
});
try {
  const [rows] = await connection.query('SELECT @@datadir AS directory');
  if (
    resolve(rows[0].directory).toLowerCase() !==
    resolve(fileURLToPath(new URL('mysql/', local))).toLowerCase()
  )
    throw new Error('La instancia conectada no pertenece a este proyecto. No se detuvo.');
  await connection.query('SHUTDOWN');
  console.log('La instancia MySQL exclusiva del proyecto se detuvo correctamente.');
} finally {
  await connection.end();
}
