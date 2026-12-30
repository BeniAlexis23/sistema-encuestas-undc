import { randomUUID, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { config } from '../config.js';
import { pool, rows } from '../db.js';
import { climateTemplate } from '../domain/template.js';
export function initialAdminCredentials(env: NodeJS.ProcessEnv, dbPassword: string) {
  const email = env.SEED_ADMIN_EMAIL?.trim().toLowerCase() ?? '';
  const password = env.SEED_ADMIN_PASSWORD ?? '';
  if (!z.email().max(190).safeParse(email).success)
    throw new Error('Configura un correo válido en SEED_ADMIN_EMAIL.');
  if (
    Array.from(password).length < 6 ||
    Buffer.byteLength(password) > 72 ||
    password.startsWith('CAMBIAR')
  )
    throw new Error(
      'Configura SEED_ADMIN_PASSWORD con una clave propia de al menos 6 caracteres y hasta 72 bytes.',
    );
  if (password === dbPassword)
    throw new Error('SEED_ADMIN_PASSWORD debe ser distinta de DB_PASSWORD.');
  return { email, password };
}
export async function seed() {
  const { email, password } = initialAdminCredentials(process.env, config.db.password);
  const officeName = 'Unidad de Recursos Humanos';
  let [office] = await rows<{ id: string }>('SELECT id FROM offices WHERE name=?', [officeName]);
  if (!office) {
    office = { id: randomUUID() };
    await pool.execute('INSERT INTO offices(id,name) VALUES(?,?)', [office.id, officeName]);
  }
  const [admin] = await rows('SELECT id FROM users WHERE email=?', [email]);
  if (!admin)
    await pool.execute('INSERT INTO users(id,name,email,password_hash,role) VALUES(?,?,?,?,?)', [
      randomUUID(),
      'Administrador UNDC',
      email,
      await bcrypt.hash(password, 12),
      'ADMIN',
    ]);
  const officerPass = process.env.SEED_OFFICER_PASSWORD;
  if (officerPass) {
    let [officer] = await rows<{ id: string }>('SELECT id FROM users WHERE email=?', [
      'rrhh@undc.edu.pe',
    ]);
    if (!officer) {
      officer = { id: randomUUID() };
      await pool.execute(
        'INSERT INTO users(id,name,email,password_hash,role,office_id) VALUES(?,?,?,?,?,?)',
        [
          officer.id,
          'Responsable de Recursos Humanos',
          'rrhh@undc.edu.pe',
          await bcrypt.hash(officerPass, 12),
          'RESPONSIBLE',
          office.id,
        ],
      );
      const t = climateTemplate();
      await pool.execute(
        'INSERT INTO surveys(id,slug,created_by,office_id,title,code,version,approval_date,definition) VALUES(?,?,?,?,?,?,?,?,?)',
        [
          randomUUID(),
          randomBytes(12).toString('base64url'),
          officer.id,
          office.id,
          t.title,
          t.code,
          t.version,
          t.approvalDate,
          JSON.stringify(t.definition),
        ],
      );
    }
  }
  console.log(
    'Cuentas iniciales verificadas. La carga no modifica claves ni encuestas existentes.',
  );
}
if (process.argv[1]?.endsWith('seed.ts')) {
  await seed();
  await pool.end();
}
