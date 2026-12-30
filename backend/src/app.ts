import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import { randomBytes, randomUUID } from 'node:crypto';
import { z, ZodError } from 'zod';
import ExcelJS from 'exceljs';
import type { RowDataPacket, PoolConnection } from 'mysql2/promise';
import { config } from './config.js';
import { pool, rows, transaction, json } from './db.js';
import { authenticated, admin, hash, canManage, HttpError, type User } from './http.js';
import {
  definitionSchema,
  validateAnswers,
  validateIdentity,
  type Definition,
  type Question,
} from './domain/survey.js';
import { climateTemplate, blankTemplate } from './domain/template.js';
import { summarize, answerLabel, type ResponseData } from './domain/results.js';
type Survey = {
  id: string;
  slug: string;
  created_by: string;
  office_id: string;
  title: string;
  code: string;
  version: string;
  approval_date: string;
  status: 'DRAFT' | 'OPEN' | 'CLOSED' | 'ARCHIVED';
  definition: Definition;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  office_name?: string;
  response_count?: number;
};
const uuid = z.uuid();
const bodySchema = z.object({
  title: z.string().trim().min(3).max(240),
  code: z.string().trim().max(100),
  version: z.string().trim().max(30),
  approvalDate: z.string().max(10),
  definition: definitionSchema,
});
const slugSchema = z.string().regex(/^[a-zA-Z0-9_-]{12,64}$/);
function serialize(s: Survey) {
  return { ...s, definition: json<Definition>(s.definition) };
}
async function getSurvey(id: string, user: User, connection?: PoolConnection) {
  uuid.parse(id);
  const sql = 'SELECT * FROM surveys WHERE id=?' + (connection ? ' FOR UPDATE' : '');
  const data = connection
    ? ((await connection.execute(sql, [id]))[0] as Survey[])
    : await rows<Survey>(sql, [id]);
  const survey = data[0];
  if (!survey || !canManage(user, survey)) throw new HttpError(404, 'Encuesta no encontrada.');
  return serialize(survey);
}
export const app = express();
// Next conserva X-Forwarded-For de Traefik. Solo Next conecta directamente con Express.
if (config.production) app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());
app.use((req, _res, next) => {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    const origin = req.get('origin');
    const allowed = new Set(config.origin.split(',').map((v) => new URL(v.trim()).origin));
    if (!config.production) {
      allowed.add(`http://${req.get('host')}`);
      allowed.add(`https://${req.get('host')}`);
    }
    if (origin ? !allowed.has(origin) : config.production)
      throw new HttpError(403, 'Origen de solicitud no permitido.');
  }
  next();
});
app.use('/api', (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
app.get('/api/health', async (_req, res) => {
  await pool.query('SELECT 1');
  res.json({ status: 'ok', database: 'mysql' });
});
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 40,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Demasiados intentos. Espera unos minutos.' },
});
app.post('/api/auth/login', loginLimiter, async (req, res) => {
  const input = z
    .object({ email: z.email().max(190), password: z.string().min(1).max(200) })
    .parse(req.body);
  const [user] = await rows<User & { password_hash: string }>(
    'SELECT id,name,email,role,office_id,active,password_hash FROM users WHERE email=?',
    [input.email.toLowerCase()],
  );
  if (!user || !user.active || !(await bcrypt.compare(input.password, user.password_hash)))
    throw new HttpError(401, 'Correo o contraseña incorrectos.');
  const token = randomBytes(32).toString('hex');
  await pool.execute(
    'INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,DATE_ADD(UTC_TIMESTAMP(), INTERVAL 12 HOUR))',
    [hash(token), user.id],
  );
  await pool.execute('DELETE FROM sessions WHERE expires_at < UTC_TIMESTAMP()');
  res
    .cookie('undc_session', token, {
      httpOnly: true,
      sameSite: 'strict',
      secure: config.secureCookie,
      maxAge: 12 * 60 * 60 * 1000,
      path: '/',
    })
    .json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        office_id: user.office_id,
      },
    });
});
app.post('/api/auth/logout', async (req, res) => {
  if (typeof req.cookies?.undc_session === 'string')
    await pool.execute('DELETE FROM sessions WHERE token_hash=?', [hash(req.cookies.undc_session)]);
  res.clearCookie('undc_session', { path: '/' }).json({ ok: true });
});
app.get('/api/auth/me', authenticated, (req, res) => res.json({ user: req.user }));
app.get('/api/offices', authenticated, async (req, res) => {
  res.json({
    offices: await rows(
      'SELECT id,name FROM offices' +
        (req.user!.role === 'ADMIN' ? '' : ' WHERE id=?') +
        ' ORDER BY name',
      req.user!.role === 'ADMIN' ? [] : [req.user!.office_id],
    ),
  });
});
app.post('/api/offices', authenticated, admin, async (req, res) => {
  const { name } = z.object({ name: z.string().trim().min(3).max(180) }).parse(req.body);
  const id = randomUUID();
  await pool.execute('INSERT INTO offices(id,name) VALUES(?,?)', [id, name]);
  res.status(201).json({ id, name });
});
app.patch('/api/offices/:id', authenticated, admin, async (req, res) => {
  const id = uuid.parse(req.params.id);
  const { name } = z.object({ name: z.string().trim().min(3).max(180) }).parse(req.body);
  await pool.execute('UPDATE offices SET name=? WHERE id=?', [name, id]);
  res.json({ ok: true });
});
app.get('/api/users', authenticated, admin, async (_req, res) =>
  res.json({
    users: await rows(
      'SELECT u.id,u.name,u.email,u.role,u.office_id,u.active,o.name office_name FROM users u LEFT JOIN offices o ON o.id=u.office_id ORDER BY u.name',
    ),
  }),
);
const userSchema = z
  .object({
    name: z.string().trim().min(2).max(160),
    email: z.email().max(190),
    role: z.enum(['ADMIN', 'RESPONSIBLE']),
    officeId: uuid.nullable(),
    password: z.string().min(12).max(100),
  })
  .refine((u) => u.role === 'ADMIN' || u.officeId !== null, {
    message: 'Asigna una oficina al responsable.',
  });
app.post('/api/users', authenticated, admin, async (req, res) => {
  const input = userSchema.parse(req.body);
  const id = randomUUID();
  await pool.execute(
    'INSERT INTO users(id,name,email,password_hash,role,office_id) VALUES(?,?,?,?,?,?)',
    [
      id,
      input.name,
      input.email.toLowerCase(),
      await bcrypt.hash(input.password, 12),
      input.role,
      input.officeId,
    ],
  );
  res.status(201).json({ id });
});
app.patch('/api/users/:id', authenticated, admin, async (req, res) => {
  const id = uuid.parse(req.params.id);
  const input = z
    .object({
      name: z.string().trim().min(2).max(160),
      active: z.boolean(),
      password: z.string().min(12).max(100).optional(),
    })
    .parse(req.body);
  if (id === req.user!.id && !input.active)
    throw new HttpError(400, 'No puedes desactivar tu propia cuenta.');
  await pool.execute('UPDATE users SET name=?,active=? WHERE id=?', [input.name, input.active, id]);
  if (input.password)
    await pool.execute('UPDATE users SET password_hash=? WHERE id=?', [
      await bcrypt.hash(input.password, 12),
      id,
    ]);
  if (!input.active || input.password)
    await pool.execute('DELETE FROM sessions WHERE user_id=?', [id]);
  res.json({ ok: true });
});
app.get('/api/surveys', authenticated, async (req, res) => {
  const where = req.user!.role === 'ADMIN' ? '' : ' WHERE s.created_by=?';
  const data = await rows<Survey>(
    'SELECT s.id,s.slug,s.title,s.code,s.version,s.status,s.office_id,s.created_by,s.created_at,s.updated_at,o.name office_name,(SELECT COUNT(*) FROM responses r WHERE r.survey_id=s.id) response_count FROM surveys s JOIN offices o ON o.id=s.office_id' +
      where +
      ' ORDER BY s.updated_at DESC',
    where ? [req.user!.id] : [],
  );
  res.json({ surveys: data });
});
app.post('/api/surveys', authenticated, async (req, res) => {
  const input = z
    .object({ template: z.enum(['blank', 'climate']), officeId: uuid.optional() })
    .parse(req.body);
  const officeId = req.user!.role === 'ADMIN' ? input.officeId : req.user!.office_id;
  if (!officeId) throw new HttpError(400, 'Selecciona la oficina responsable.');
  const template = input.template === 'climate' ? climateTemplate() : blankTemplate();
  const id = randomUUID();
  const slug = randomBytes(12).toString('base64url');
  await pool.execute(
    'INSERT INTO surveys(id,slug,created_by,office_id,title,code,version,approval_date,definition) VALUES(?,?,?,?,?,?,?,?,?)',
    [
      id,
      slug,
      req.user!.id,
      officeId,
      template.title,
      template.code,
      template.version,
      template.approvalDate,
      JSON.stringify(template.definition),
    ],
  );
  res.status(201).json({ survey: await getSurvey(id, req.user!) });
});
app.get('/api/surveys/:id', authenticated, async (req, res) =>
  res.json({ survey: await getSurvey(String(req.params.id), req.user!) }),
);
app.put('/api/surveys/:id', authenticated, async (req, res) => {
  const input = bodySchema.parse(req.body);
  await transaction(async (c) => {
    const s = await getSurvey(String(req.params.id), req.user!, c);
    if (s.published_at || s.status !== 'DRAFT')
      throw new HttpError(409, 'La encuesta está publicada. Duplica para realizar cambios.');
    await c.execute(
      'UPDATE surveys SET title=?,code=?,version=?,approval_date=?,definition=? WHERE id=?',
      [
        input.title,
        input.code,
        input.version,
        input.approvalDate,
        JSON.stringify(input.definition),
        s.id,
      ],
    );
  });
  res.json({ survey: await getSurvey(String(req.params.id), req.user!) });
});
app.post('/api/surveys/:id/status', authenticated, async (req, res) => {
  const { status } = z.object({ status: z.enum(['OPEN', 'CLOSED', 'ARCHIVED']) }).parse(req.body);
  await transaction(async (c) => {
    const s = await getSurvey(String(req.params.id), req.user!, c);
    if (s.status === 'ARCHIVED')
      throw new HttpError(
        409,
        'Una encuesta archivada se conserva para consulta. Duplica para reutilizarla.',
      );
    if (status === 'OPEN') {
      const date = s.approval_date;
      const validDate =
        /^\d{4}-\d{2}-\d{2}$/.test(date) &&
        !Number.isNaN(Date.parse(date)) &&
        new Date(date).toISOString().slice(0, 10) === date;
      if (!s.code || !s.version || !validDate)
        throw new HttpError(
          400,
          'Completa el código aprobado, la versión y una fecha de aprobación válida.',
        );
      definitionSchema.parse(s.definition);
    }
    if (s.status === 'DRAFT' && status === 'CLOSED')
      throw new HttpError(400, 'Publica la encuesta antes de cerrarla.');
    await c.execute(
      "UPDATE surveys SET status=?,published_at=IF(?='OPEN',COALESCE(published_at,UTC_TIMESTAMP()),published_at) WHERE id=?",
      [status, status, s.id],
    );
  });
  res.json({ survey: await getSurvey(String(req.params.id), req.user!) });
});
app.post('/api/surveys/:id/duplicate', authenticated, async (req, res) => {
  const s = await getSurvey(String(req.params.id), req.user!);
  const id = randomUUID();
  await pool.execute(
    'INSERT INTO surveys(id,slug,created_by,office_id,title,code,version,approval_date,definition) VALUES(?,?,?,?,?,?,?,?,?)',
    [
      id,
      randomBytes(12).toString('base64url'),
      req.user!.id,
      s.office_id,
      `${s.title.slice(0, 225)} (copia)`,
      s.code,
      '',
      '',
      JSON.stringify(s.definition),
    ],
  );
  res.status(201).json({ survey: await getSurvey(id, req.user!) });
});
app.get('/api/surveys/:id/invitations', authenticated, async (req, res) => {
  const s = await getSurvey(String(req.params.id), req.user!);
  res.json({
    counts: (
      await rows(
        'SELECT COUNT(*) total,COALESCE(SUM(used),0) used FROM invitations WHERE survey_id=?',
        [s.id],
      )
    )[0],
  });
});
app.post('/api/surveys/:id/invitations', authenticated, async (req, res) => {
  const { count } = z.object({ count: z.number().int().min(1).max(500) }).parse(req.body);
  const invitations = await transaction(async (c) => {
    const s = await getSurvey(String(req.params.id), req.user!, c);
    if (!s.published_at || s.status === 'ARCHIVED' || s.definition.accessMode !== 'INVITE')
      throw new HttpError(400, 'Publica una encuesta con invitaciones antes de generar enlaces.');
    const result = [];
    for (let i = 0; i < count; i++) {
      const token = randomBytes(24).toString('base64url');
      await c.execute('INSERT INTO invitations(id,survey_id,token_hash) VALUES(?,?,?)', [
        randomUUID(),
        s.id,
        hash(token),
      ]);
      result.push({ path: `/s/${s.slug}?invitacion=${token}` });
    }
    return result;
  });
  res.status(201).json({ invitations });
});
async function resultsFor(id: string, user: User) {
  const survey = await getSurvey(id, user);
  const responses = (
    await rows<ResponseData>(
      'SELECT id,identity,answers,created_at FROM responses WHERE survey_id=? ORDER BY created_at DESC',
      [id],
    )
  ).map((r) => ({
    ...r,
    answers: json(r.answers),
    identity: survey.definition.anonymous ? null : json(r.identity),
  }));
  return { survey, responses, summary: summarize(survey.definition, responses) };
}
app.get('/api/surveys/:id/results', authenticated, async (req, res) =>
  res.json(await resultsFor(String(req.params.id), req.user!)),
);
app.get('/api/surveys/:id/export', authenticated, async (req, res) => {
  const { survey, responses, summary } = await resultsFor(String(req.params.id), req.user!);
  const book = new ExcelJS.Workbook();
  book.creator = 'Universidad Nacional de Cañete';
  const meta = book.addWorksheet('Encuesta');
  meta.addRows([
    ['Encuesta', survey.title],
    ['Código', survey.code],
    ['Versión', survey.version],
    ['Fecha de aprobación', survey.approval_date],
    ['Respuestas', responses.length],
    ['Identificación', survey.definition.anonymous ? 'Anónima' : 'Identificada'],
  ]);
  meta.columns = [{ width: 25 }, { width: 100 }];
  const sheet = book.addWorksheet('Respuestas');
  const qs = survey.definition.sections.flatMap((s) => s.questions);
  const cols = qs.flatMap<{ q: Question; row: string | null; label: string }>((q) =>
    q.type === 'matrix'
      ? q.rows.map((r) => ({ q, row: r.id, label: `${q.title}: ${r.label}` }))
      : [{ q, row: null, label: q.title }],
  );
  const identityFields = survey.definition.anonymous ? [] : survey.definition.identityFields;
  sheet.addRow(['N°', 'Fecha UTC', ...identityFields, ...cols.map((c) => c.label)]);
  responses.forEach((r, i) =>
    sheet.addRow([
      i + 1,
      r.created_at,
      ...identityFields.map((f) => r.identity?.[f] || ''),
      ...cols.map((c) =>
        c.row
          ? c.q.options.find(
              (o) => o.id === (r.answers[c.q.id] as Record<string, string> | undefined)?.[c.row!],
            )?.label || ''
          : answerLabel(c.q, r.answers[c.q.id]),
      ),
    ]),
  );
  const totals = book.addWorksheet('Resumen');
  totals.addRow([
    'Sección',
    'Pregunta / fila',
    'Opción',
    'Cantidad válida',
    'Cantidad opción',
    'Porcentaje',
    'Promedio',
  ]);
  for (const s of summary)
    for (const q of s.questions) {
      if ('rows' in q) {
        for (const r of q.rows)
          for (const d of r.distribution)
            totals.addRow([
              s.title,
              r.label,
              d.label,
              r.answered,
              d.count,
              d.percentage,
              r.average,
            ]);
        totals.addRow([s.title, q.title, 'Promedio dimensión', q.answered, '', '', q.average]);
      } else if ('distribution' in q)
        for (const d of q.distribution)
          totals.addRow([
            s.title,
            q.title,
            d.label,
            q.answered,
            d.count,
            d.percentage,
            'average' in q ? q.average : '',
          ]);
      else totals.addRow([s.title, q.title, 'Texto', q.answered]);
    }
  for (const ws of [sheet, totals]) {
    ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF245A35' } };
    ws.views = [{ state: 'frozen', ySplit: 1 }];
    ws.columns.forEach((c) => {
      c.width = 32;
    });
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: ws.columnCount } };
  }
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  );
  res.setHeader('Content-Disposition', `attachment; filename="encuesta-${survey.slug}.xlsx"`);
  await book.xlsx.write(res);
  res.end();
});
app.get('/api/public/:slug', async (req, res) => {
  const slug = slugSchema.parse(req.params.slug);
  const [raw] = await rows<Survey>('SELECT * FROM surveys WHERE slug=?', [slug]);
  if (!raw || !raw.published_at || raw.status === 'ARCHIVED')
    throw new HttpError(404, 'Encuesta no disponible.');
  const s = serialize(raw);
  if (s.status !== 'OPEN')
    throw new HttpError(410, 'La encuesta está cerrada. Gracias por tu interés.');
  if (s.definition.accessMode === 'INVITE') {
    const token = z
      .string()
      .max(128)
      .parse(req.query.invitacion || '');
    const [invite] = await rows<{ used: boolean }>(
      'SELECT used FROM invitations WHERE survey_id=? AND token_hash=?',
      [s.id, hash(token)],
    );
    if (!invite || invite.used)
      throw new HttpError(403, 'La invitación no es válida o ya fue utilizada.');
  }
  res.json({
    survey: {
      id: s.id,
      slug: s.slug,
      title: s.title,
      code: s.code,
      version: s.version,
      approval_date: s.approval_date,
      definition: s.definition,
    },
  });
});
const submitLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Demasiados envíos. Espera un minuto.' },
});
app.post('/api/public/:slug/responses', submitLimiter, async (req, res) => {
  const slug = slugSchema.parse(req.params.slug);
  const input = z
    .object({
      submissionKey: uuid,
      browserId: uuid,
      invitation: z.string().max(128).optional(),
      answers: z.unknown(),
      identity: z.unknown().optional(),
    })
    .parse(req.body);
  const result = await transaction(async (c) => {
    const [data] = await c.execute<RowDataPacket[]>(
      'SELECT * FROM surveys WHERE slug=? FOR UPDATE',
      [slug],
    );
    const raw = data[0] as Survey | undefined;
    if (!raw) throw new HttpError(404, 'Encuesta no encontrada.');
    const s = serialize(raw);
    const [existing] = await c.execute<RowDataPacket[]>(
      'SELECT id FROM responses WHERE survey_id=? AND submission_key=?',
      [s.id, input.submissionKey],
    );
    if (existing.length) return { ok: true, replayed: true };
    if (s.status !== 'OPEN' || !s.published_at)
      throw new HttpError(410, 'Esta encuesta ya no recibe respuestas.');
    const { answers, errors } = validateAnswers(s.definition, input.answers);
    if (Object.keys(errors).length)
      throw new HttpError(400, 'Revisa las preguntas señaladas.', errors);
    let identity;
    try {
      identity = validateIdentity(s.definition, input.identity);
    } catch (error) {
      throw new HttpError(400, (error as Error).message);
    }
    if (s.definition.accessMode === 'INVITE') {
      const [invites] = await c.execute<RowDataPacket[]>(
        'SELECT id,used FROM invitations WHERE survey_id=? AND token_hash=? FOR UPDATE',
        [s.id, hash(input.invitation || '')],
      );
      if (!invites[0] || invites[0].used)
        throw new HttpError(403, 'La invitación no es válida o ya fue utilizada.');
      // No se guarda relación entre invitación y respuesta ni fecha de uso de la invitación.
      await c.execute('UPDATE invitations SET used=1 WHERE id=?', [invites[0].id]);
    }
    const respondent =
      s.definition.accessMode === 'OPEN' ? hash(`${s.id}:${input.browserId}`) : null;
    if (respondent) {
      const [sent] = await c.execute<RowDataPacket[]>(
        'SELECT id FROM responses WHERE survey_id=? AND respondent_key=?',
        [s.id, respondent],
      );
      if (sent.length)
        throw new HttpError(409, 'Este navegador ya envió una respuesta para esta encuesta.');
    }
    await c.execute(
      'INSERT INTO responses(id,survey_id,submission_key,respondent_key,identity,answers) VALUES(?,?,?,?,?,?)',
      [
        randomUUID(),
        s.id,
        input.submissionKey,
        respondent,
        identity ? JSON.stringify(identity) : null,
        JSON.stringify(answers),
      ],
    );
    return { ok: true, replayed: false };
  });
  res.status(result.replayed ? 200 : 201).json(result);
});
app.use((_req, _res, next) => next(new HttpError(404, 'Recurso no encontrado.')));
app.use(
  (error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (error instanceof HttpError) {
      res.status(error.status).json({ error: error.message, details: error.details });
      return;
    }
    if (error instanceof ZodError) {
      res.status(400).json({ error: error.issues.map((i) => i.message).join(' ') });
      return;
    }
    const e = error as { code?: string; type?: string };
    if (e.code === 'ER_DUP_ENTRY') {
      res.status(409).json({ error: 'Ya existe un registro con esos datos.' });
      return;
    }
    if (e.code === 'ER_NO_REFERENCED_ROW_2') {
      res.status(400).json({ error: 'La oficina seleccionada no existe.' });
      return;
    }
    if (e.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'El cuerpo de la solicitud no es JSON válido.' });
      return;
    }
    if (e.type === 'entity.too.large') {
      res.status(413).json({ error: 'El formulario supera el tamaño permitido.' });
      return;
    }
    console.error(
      'Error de API:',
      e.code || (error instanceof Error ? error.message : 'desconocido'),
    );
    res.status(500).json({
      error: 'No se pudo completar la operación. Revisa la conexión del servidor con MySQL.',
    });
  },
);
