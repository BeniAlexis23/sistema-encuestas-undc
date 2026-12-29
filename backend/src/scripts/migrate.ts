import { readFile } from 'node:fs/promises';
import { pool } from '../db.js';
export async function migrate() {
  const sql = await readFile(new URL('../migrations/001_initial.sql', import.meta.url), 'utf8');
  for (const statement of sql
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean))
    await pool.query(statement);
}
if (process.argv[1]?.endsWith('migrate.ts')) {
  await migrate();
  console.log('Migración MySQL completada.');
  await pool.end();
}
