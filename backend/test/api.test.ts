import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import ExcelJS from 'exceljs';
process.env.DB_NAME = 'encuestas_undc_test';
const { app } = await import('../src/app.js');
const { pool, rows, json } = await import('../src/db.js');
const { migrate } = await import('../src/scripts/migrate.js');
const admin = request.agent(app),
  first = request.agent(app),
  second = request.agent(app);
const password = 'ClaveTest-Segura-2026';
const run = randomUUID();
const officeId = randomUUID(),
  otherOffice = randomUUID();
const userIds = [randomUUID(), randomUUID(), randomUUID()];
let surveyId = '',
  slug = '',
  inviteSurvey = '',
  inviteSlug = '',
  identifiedId = '',
  identifiedSlug = '';
const created: string[] = [];
const meta = { code: 'F-TEST-001', version: '01', approvalDate: '2026-12-29' };
const def = {
  description: 'Prueba',
  thankYou: 'Gracias',
  anonymous: true,
  accessMode: 'OPEN',
  identityFields: ['name', 'email'],
  sections: [
    {
      id: 'section',
      title: 'Sección',
      description: '',
      questions: [
        {
          id: 'q',
          title: 'Escala',
          type: 'scale',
          required: true,
          options: [],
          rows: [],
          min: 0,
          max: 10,
          minLabel: 'Bajo',
          maxLabel: 'Alto',
        },
        {
          id: 'text',
          title: 'Comentario',
          type: 'long',
          required: false,
          options: [],
          rows: [],
          min: 1,
          max: 5,
          minLabel: '',
          maxLabel: '',
        },
      ],
    },
  ],
};
before(async () => {
  assert.equal(process.env.DB_NAME, 'encuestas_undc_test');
  await migrate();
  await pool.execute('INSERT INTO offices(id,name) VALUES(?,?),(?,?)', [
    officeId,
    `Oficina ${run}`,
    otherOffice,
    `Otra oficina ${run}`,
  ]);
  const pass = await bcrypt.hash(password, 4);
  for (let i = 0; i < 3; i++)
    await pool.execute(
      'INSERT INTO users(id,name,email,password_hash,role,office_id) VALUES(?,?,?,?,?,?)',
      [
        userIds[i],
        `Persona ${i}`,
        `${run}-${i}@example.org`,
        pass,
        i === 0 ? 'ADMIN' : 'RESPONSIBLE',
        i === 2 ? otherOffice : officeId,
      ],
    );
  for (const [i, agent] of [admin, first, second].entries()) {
    const r = await agent
      .post('/api/auth/login')
      .send({ email: `${run}-${i}@example.org`, password });
    assert.equal(r.status, 200);
  }
});
after(async () => {
  for (const id of created) {
    await pool.execute('DELETE FROM responses WHERE survey_id=?', [id]);
    await pool.execute('DELETE FROM invitations WHERE survey_id=?', [id]);
    await pool.execute('DELETE FROM surveys WHERE id=?', [id]);
  }
  for (const id of userIds) {
    await pool.execute('DELETE FROM sessions WHERE user_id=?', [id]);
    await pool.execute('DELETE FROM users WHERE id=?', [id]);
  }
  await pool.execute('DELETE FROM offices WHERE id IN (?,?)', [officeId, otherOffice]);
  await pool.end();
});
test('sesiones, permisos administrativos y protección de origen', async () => {
  assert.equal((await request(app).get('/api/surveys')).status, 401);
  assert.equal((await first.get('/api/users')).status, 403);
  assert.equal((await first.post('/api/offices').send({ name: 'Prohibido' })).status, 403);
  assert.equal(
    (
      await admin
        .post('/api/offices')
        .set('Origin', 'https://evil.example')
        .send({ name: 'Prohibido' })
    ).status,
    403,
  );
  assert.equal(
    (
      await request(app)
        .post('/api/auth/login')
        .send({ email: `${run}-0@example.org`, password: 'incorrecta' })
    ).status,
    401,
  );
});
test('crear, validar metadatos, publicar y bloquear edición aun sin respuestas', async () => {
  const r = await first.post('/api/surveys').send({ template: 'blank', officeId: otherOffice });
  assert.equal(r.status, 201);
  surveyId = r.body.survey.id;
  slug = r.body.survey.slug;
  created.push(surveyId);
  assert.equal(r.body.survey.office_id, officeId);
  assert.equal(
    (await first.post(`/api/surveys/${surveyId}/status`).send({ status: 'OPEN' })).status,
    400,
  );
  assert.equal(
    (
      await first
        .put(`/api/surveys/${surveyId}`)
        .send({ title: 'Encuesta de prueba', ...meta, definition: def })
    ).status,
    200,
  );
  assert.equal(
    (await first.post(`/api/surveys/${surveyId}/status`).send({ status: 'OPEN' })).status,
    200,
  );
  assert.equal(
    (
      await first
        .put(`/api/surveys/${surveyId}`)
        .send({ title: 'Alterada', ...meta, definition: def })
    ).status,
    409,
  );
  const pub = await request(app).get(`/api/public/${slug}`);
  assert.equal(pub.status, 200);
  assert.equal(pub.body.survey.created_by, undefined);
});
test('aislamiento por creador protege consultas, cambios, duplicación, invitaciones y Excel', async () => {
  const list = await second.get('/api/surveys');
  assert.ok(!list.body.surveys.some((s: { id: string }) => s.id === surveyId));
  for (const suffix of ['', '/results', '/export', '/invitations'])
    assert.equal((await second.get(`/api/surveys/${surveyId}${suffix}`)).status, 404);
  for (const suffix of ['/duplicate', '/status', '/invitations'])
    assert.equal(
      (
        await second
          .post(`/api/surveys/${surveyId}${suffix}`)
          .send(suffix === '/status' ? { status: 'CLOSED' } : { count: 1 })
      ).status,
      404,
    );
  assert.equal(
    (
      await second
        .put(`/api/surveys/${surveyId}`)
        .send({ title: 'Prohibido', ...meta, definition: def })
    ).status,
    404,
  );
  assert.equal((await admin.get(`/api/surveys/${surveyId}`)).status, 200);
});
test('enlace abierto: valida respuestas, descarta identidad y evita repeticiones por navegador', async () => {
  const browserId = randomUUID(),
    submissionKey = randomUUID();
  const body = {
    submissionKey,
    browserId,
    answers: { q: 0, text: '=SUM(1,2)' },
    identity: { name: 'No debe guardarse' },
  };
  assert.equal(
    (
      await request(app)
        .post(`/api/public/${slug}/responses`)
        .send({ ...body, answers: { q: 100 } })
    ).status,
    400,
  );
  assert.equal((await request(app).post(`/api/public/${slug}/responses`).send(body)).status, 201);
  assert.equal((await request(app).post(`/api/public/${slug}/responses`).send(body)).status, 200);
  assert.equal(
    (
      await request(app)
        .post(`/api/public/${slug}/responses`)
        .send({ ...body, submissionKey: randomUUID() })
    ).status,
    409,
  );
  const results = await first.get(`/api/surveys/${surveyId}/results`);
  assert.equal(results.body.responses.length, 1);
  assert.equal(results.body.responses[0].identity, null);
  assert.equal(results.body.summary[0].questions[0].average, 0);
  const [stored] = await rows<{ identity: unknown }>(
    'SELECT identity FROM responses WHERE survey_id=?',
    [surveyId],
  );
  assert.equal(stored.identity, null);
});
test('Excel se abre, contiene resumen coherente y exporta texto sin convertirlo en fórmula', async () => {
  const result = await first
    .get(`/api/surveys/${surveyId}/export`)
    .buffer(true)
    .parse((res, callback) => {
      const chunks: Buffer[] = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => callback(null, Buffer.concat(chunks)));
    });
  assert.equal(result.status, 200);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(result.body);
  assert.equal(wb.worksheets.length, 3);
  assert.equal(wb.getWorksheet('Respuestas')?.getCell('C2').value, 0);
  assert.equal(wb.getWorksheet('Respuestas')?.getCell('D2').value, '=SUM(1,2)');
  assert.equal(wb.getWorksheet('Respuestas')?.getCell('D2').type, ExcelJS.ValueType.String);
});
test('invitaciones: validación no consume y los envíos simultáneos solo aceptan una respuesta anónima', async () => {
  const r = await first.post('/api/surveys').send({ template: 'blank' });
  inviteSurvey = r.body.survey.id;
  inviteSlug = r.body.survey.slug;
  created.push(inviteSurvey);
  await first
    .put(`/api/surveys/${inviteSurvey}`)
    .send({ title: 'Invitaciones', ...meta, definition: { ...def, accessMode: 'INVITE' } });
  await first.post(`/api/surveys/${inviteSurvey}/status`).send({ status: 'OPEN' });
  const inv = await first.post(`/api/surveys/${inviteSurvey}/invitations`).send({ count: 1 });
  assert.equal(inv.status, 201);
  const token = new URL(inv.body.invitations[0].path, 'http://localhost').searchParams.get(
    'invitacion',
  );
  assert.equal((await request(app).get(`/api/public/${inviteSlug}`)).status, 403);
  assert.equal(
    (await request(app).get(`/api/public/${inviteSlug}?invitacion=${token}`)).status,
    200,
  );
  assert.equal(
    (
      await request(app).post(`/api/public/${inviteSlug}/responses`).send({
        submissionKey: randomUUID(),
        browserId: randomUUID(),
        invitation: token,
        answers: {},
      })
    ).status,
    400,
  );
  const send = () =>
    request(app)
      .post(`/api/public/${inviteSlug}/responses`)
      .send({
        submissionKey: randomUUID(),
        browserId: randomUUID(),
        invitation: token,
        answers: { q: 5 },
      });
  const both = await Promise.all([send(), send()]);
  assert.deepEqual(both.map((r) => r.status).sort(), [201, 403]);
  const result = await first.get(`/api/surveys/${inviteSurvey}/results`);
  assert.equal(result.body.responses.length, 1);
  assert.equal(result.body.responses[0].identity, null);
  const [row] = await rows<{ respondent_key: unknown }>(
    'SELECT respondent_key FROM responses WHERE survey_id=?',
    [inviteSurvey],
  );
  assert.equal(row.respondent_key, null);
  assert.equal(
    (await request(app).get(`/api/public/${inviteSlug}?invitacion=${token}`)).status,
    403,
  );
});
test('identificación: campos definidos obligatorios y no se guardan datos adicionales', async () => {
  const r = await first.post('/api/surveys').send({ template: 'blank' });
  identifiedId = r.body.survey.id;
  identifiedSlug = r.body.survey.slug;
  created.push(identifiedId);
  await first.put(`/api/surveys/${identifiedId}`).send({
    title: 'Identificada',
    ...meta,
    definition: { ...def, anonymous: false, identityFields: ['name'] },
  });
  await first.post(`/api/surveys/${identifiedId}/status`).send({ status: 'OPEN' });
  const payload = { submissionKey: randomUUID(), browserId: randomUUID(), answers: { q: 8 } };
  assert.equal(
    (await request(app).post(`/api/public/${identifiedSlug}/responses`).send(payload)).status,
    400,
  );
  assert.equal(
    (
      await request(app)
        .post(`/api/public/${identifiedSlug}/responses`)
        .send({
          ...payload,
          identity: { name: 'Participante de prueba', email: 'extra@example.org' },
        })
    ).status,
    201,
  );
  const result = await first.get(`/api/surveys/${identifiedId}/results`);
  assert.deepEqual(result.body.responses[0].identity, { name: 'Participante de prueba' });
});
test('cerrar, reabrir, duplicar y archivar conservan respuestas y separan enlaces', async () => {
  assert.equal(
    (await first.post(`/api/surveys/${surveyId}/status`).send({ status: 'CLOSED' })).status,
    200,
  );
  assert.equal((await request(app).get(`/api/public/${slug}`)).status, 410);
  assert.equal(
    (await first.post(`/api/surveys/${surveyId}/status`).send({ status: 'OPEN' })).status,
    200,
  );
  const copy = await first.post(`/api/surveys/${surveyId}/duplicate`);
  assert.equal(copy.status, 201);
  created.push(copy.body.survey.id);
  assert.notEqual(copy.body.survey.slug, slug);
  assert.equal(copy.body.survey.version, '');
  assert.equal(copy.body.survey.published_at, null);
  const result = await first.get(`/api/surveys/${copy.body.survey.id}/results`);
  assert.equal(result.body.responses.length, 0);
  assert.equal(
    (await first.post(`/api/surveys/${surveyId}/status`).send({ status: 'ARCHIVED' })).status,
    200,
  );
  assert.equal((await request(app).get(`/api/public/${slug}`)).status, 404);
  assert.equal((await first.get(`/api/surveys/${surveyId}/results`)).body.responses.length, 1);
});
test('cerrar sesión invalida la cookie de sesión existente', async () => {
  await second.post('/api/auth/logout');
  assert.equal((await second.get('/api/surveys')).status, 401);
});
