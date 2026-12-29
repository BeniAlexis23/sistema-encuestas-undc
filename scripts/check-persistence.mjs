import { readFile, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
const root = new URL('../', import.meta.url);
const env = dotenv.parse(await readFile(new URL('backend/.env', root), 'utf8'));
const phase = process.argv[2];
const base = 'http://localhost:3000/api';
const login = await fetch(base + '/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: env.SEED_ADMIN_EMAIL, password: env.SEED_ADMIN_PASSWORD }),
});
if (!login.ok) throw new Error('No se pudo ingresar para la verificación.');
const cookie = login.headers.get('set-cookie').split(';')[0];
async function api(path, body) {
  const r = await fetch(base + path, {
    method: body ? 'POST' : 'GET',
    headers: { Cookie: cookie, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error);
  return d;
}
const fixture = new URL('.local/persistence-check.json', root);
if (phase === 'prepare') {
  const { offices } = await api('/offices');
  const { survey } = await api('/surveys', { template: 'blank', officeId: offices[0].id });
  const q = survey.definition.sections[0].questions[0];
  q.required = true;
  q.title = 'Respuesta de comprobación de persistencia';
  const put = await fetch(base + `/surveys/${survey.id}`, {
    method: 'PUT',
    headers: { Cookie: cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: 'Comprobación temporal de persistencia',
      code: 'F-PRUEBA-PERSISTENCIA',
      version: '01',
      approvalDate: '2026-12-29',
      definition: survey.definition,
    }),
  });
  if (!put.ok) throw new Error('No se pudo preparar el formulario.');
  await api(`/surveys/${survey.id}/status`, { status: 'OPEN' });
  await api(`/public/${survey.slug}/responses`, {
    submissionKey: randomUUID(),
    browserId: randomUUID(),
    answers: { [q.id]: 'Dato ficticio conservado después del reinicio.' },
  });
  await writeFile(fixture, JSON.stringify({ id: survey.id, q: q.id }));
  console.log('Respuesta ficticia guardada en MySQL; lista para reiniciar API, frontend y base.');
} else if (phase === 'verify') {
  const state = JSON.parse(await readFile(fixture, 'utf8'));
  const result = await api(`/surveys/${state.id}/results`);
  if (
    result.responses.length !== 1 ||
    result.responses[0].answers[state.q] !== 'Dato ficticio conservado después del reinicio.'
  )
    throw new Error('La comprobación de persistencia no coincide.');
  const serverPublicKey = await readFile(new URL('.local/mysql/public_key.pem', root), 'utf8');
  const connection = await mysql.createConnection({
    host: env.DB_HOST,
    port: Number(env.DB_PORT),
    database: env.DB_NAME,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    serverPublicKey,
  });
  try {
    await connection.execute('DELETE FROM responses WHERE survey_id=?', [state.id]);
    await connection.execute('DELETE FROM surveys WHERE id=?', [state.id]);
  } finally {
    await connection.end();
  }
  console.log(
    'Persistencia confirmada tras reiniciar. Se eliminaron únicamente los registros ficticios de esta comprobación.',
  );
} else throw new Error('Usa prepare o verify.');
await api('/auth/logout', {});
