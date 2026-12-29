import { randomUUID, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { pool, rows } from '../db.js';
import { climateTemplate } from '../domain/template.js';
export async function seed() {
  const email = process.env.SEED_ADMIN_EMAIL;
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!email || !password || password.length < 12 || password.startsWith('CAMBIAR'))
    throw new Error(
      'Configura SEED_ADMIN_EMAIL y una SEED_ADMIN_PASSWORD propia de al menos 12 caracteres.',
    );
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
