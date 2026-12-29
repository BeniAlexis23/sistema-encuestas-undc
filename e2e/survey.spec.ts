import { test, expect } from '@playwright/test';
import { readFile, mkdir } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
const env = dotenv.parse(await readFile(new URL('../backend/.env', import.meta.url), 'utf8'));
const key = await readFile(new URL('../.local/mysql/public_key.pem', import.meta.url), 'utf8');
const db = mysql.createPool({
  host: env.DB_HOST,
  port: Number(env.DB_PORT),
  database: env.DB_NAME,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  serverPublicKey: key,
});
const created: string[] = [];
test.afterAll(async () => {
  for (const id of created) {
    await db.execute('DELETE FROM responses WHERE survey_id=?', [id]);
    await db.execute('DELETE FROM invitations WHERE survey_id=?', [id]);
    await db.execute('DELETE FROM surveys WHERE id=?', [id]);
  }
  await db.end();
});
test('acceso por dirección LAN y autenticación desde navegador móvil', async ({ browser }) => {
  test.skip(
    !process.env.E2E_LAN_URL,
    'Define E2E_LAN_URL para comprobar la dirección LAN del anfitrión.',
  );
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  await page.goto(process.env.E2E_LAN_URL + '/login');
  await page.getByLabel('Correo electrónico', { exact: true }).fill(env.SEED_ADMIN_EMAIL);
  await page.getByLabel('Contraseña', { exact: true }).fill(env.SEED_ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Ingresar al panel' }).click();
  await expect(page.getByRole('heading', { name: 'Tus encuestas' })).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  ).toBeTruthy();
  await context.close();
});
test('administrador crea y publica; celular responde; se consulta resultado y Excel', async ({
  page,
  browser,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await mkdir('.local/screenshots', { recursive: true });
  await page.goto('/login');
  await page.screenshot({ path: '.local/screenshots/login.png', fullPage: true });
  await page.getByLabel('Correo electrónico', { exact: true }).fill(env.SEED_ADMIN_EMAIL);
  await page.getByLabel('Contraseña', { exact: true }).fill(env.SEED_ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Ingresar al panel' }).click();
  await expect(page.getByRole('heading', { name: 'Tus encuestas' })).toBeVisible();
  await expect(
    page.getByText('Encuesta de satisfacción - Clima laboral', { exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: '.local/screenshots/dashboard.png', fullPage: true });
  await page.getByRole('button', { name: 'Nueva encuesta', exact: true }).click();
  await page.getByRole('button', { name: 'Crear borrador' }).click();
  await page.waitForURL(/\/admin\/surveys\/[\da-f-]+$/);
  const id = page.url().split('/').at(-1)!;
  created.push(id);
  await page.getByRole('button', { name: 'Configuración', exact: true }).click();
  await page
    .getByLabel('Título de la encuesta', { exact: true })
    .fill('Validación de servicio - ' + randomUUID().slice(0, 8));
  await page.getByLabel('Código aprobado *', { exact: true }).fill('F-PRUEBA-001');
  await page.getByLabel('Versión *', { exact: true }).fill('01');
  await page.getByLabel('Fecha de aprobación *', { exact: true }).fill('2026-12-29');
  await page.getByRole('button', { name: 'Preguntas', exact: true }).click();
  await page.getByLabel('Pregunta', { exact: true }).fill('¿Cómo valoras el servicio?');
  await page.getByLabel('Tipo de respuesta', { exact: true }).selectOption('scale');
  await page.getByLabel('Valor mínimo', { exact: true }).fill('0');
  await page.getByLabel('Valor máximo', { exact: true }).fill('10');
  await page.getByLabel('Respuesta obligatoria', { exact: true }).check();
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByText('Borrador guardado.', { exact: true })).toBeVisible();
  await page.screenshot({ path: '.local/screenshots/editor.png', fullPage: true });
  await page.getByRole('button', { name: 'Vista previa', exact: true }).click();
  await page.getByRole('radio', { name: '7', exact: true }).check();
  await page.getByRole('button', { name: 'Finalizar vista previa' }).click();
  await expect(page.getByRole('heading', { name: 'Vista previa completada' })).toBeVisible();
  await page.getByRole('button', { name: 'Volver al editor' }).click();
  await page.getByRole('button', { name: 'Publicar encuesta', exact: true }).click();
  const link = page.getByLabel('Enlace público', { exact: true });
  await expect(link).toBeVisible();
  const publicUrl = await link.inputValue();
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const participant = await mobile.newPage();
  participant.on('pageerror', (e) => errors.push(e.message));
  await participant.goto(publicUrl);
  await expect(participant.getByText('Esta encuesta es anónima.', { exact: false })).toBeVisible();
  await participant.getByRole('radio', { name: '10', exact: true }).check();
  await participant.screenshot({ path: '.local/screenshots/form-mobile.png', fullPage: true });
  expect(
    await participant.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  ).toBeTruthy();
  await participant.getByRole('button', { name: 'Enviar respuestas', exact: true }).click();
  await expect(
    participant.getByRole('heading', { name: 'Tu respuesta fue registrada' }),
  ).toBeVisible();
  const again = await mobile.newPage();
  await again.goto(publicUrl);
  await again.getByRole('radio', { name: '9', exact: true }).check();
  await again.getByRole('button', { name: 'Enviar respuestas', exact: true }).click();
  await expect(
    again.getByRole('alert').filter({ hasText: 'Este navegador ya envió' }),
  ).toBeVisible();
  await mobile.close();
  await page.getByRole('link', { name: 'Resultados', exact: true }).click();
  await expect(page.getByText('1 respuestas válidas', { exact: true })).toBeVisible();
  await expect(page.getByText('10', { exact: true }).first()).toBeVisible();
  await page.screenshot({ path: '.local/screenshots/results.png', fullPage: true });
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar Excel', exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.xlsx$/);
  await download.saveAs('.local/e2e-export.xlsx');
  await page.getByRole('button', { name: 'Respuestas individuales', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Detalle de la respuesta' })).toBeVisible();
  await page.getByRole('link', { name: 'Volver a la encuesta', exact: true }).click();
  await page.getByRole('button', { name: 'Cerrar recepción', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Reabrir recepción' })).toBeVisible();
  const closed = await browser.newPage();
  await closed.goto(publicUrl);
  await expect(closed.getByRole('alert').filter({ hasText: 'cerrada' })).toBeVisible();
  await closed.close();
  await page.getByRole('button', { name: 'Configuración', exact: true }).click();
  await page.getByRole('button', { name: 'Duplicar encuesta', exact: true }).last().click();
  await page.waitForURL(
    (url) => url.pathname.startsWith('/admin/surveys/') && !url.pathname.includes(id),
  );
  created.push(page.url().split('/').at(-1)!);
  await expect(page.getByText('Borrador', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});
test('plantilla institucional: 21 enunciados de matrices y recorrido móvil completo', async ({
  request,
  browser,
}) => {
  const login = await request.post('/api/auth/login', {
    data: { email: env.SEED_ADMIN_EMAIL, password: env.SEED_ADMIN_PASSWORD },
  });
  expect(login.ok()).toBeTruthy();
  const offices = await (await request.get('/api/offices')).json();
  const create = await (
    await request.post('/api/surveys', {
      data: { template: 'climate', officeId: offices.offices[0].id },
    })
  ).json();
  const s = create.survey;
  created.push(s.id);
  s.definition.sections.forEach((section: { questions: { type: string; required: boolean }[] }) =>
    section.questions.forEach((q) => {
      if (q.type === 'matrix') q.required = true;
    }),
  );
  const saved = await request.put(`/api/surveys/${s.id}`, {
    data: {
      title: s.title,
      code: s.code,
      version: s.version,
      approvalDate: s.approval_date,
      definition: s.definition,
    },
  });
  expect(saved.ok()).toBeTruthy();
  expect(
    (await request.post(`/api/surveys/${s.id}/status`, { data: { status: 'OPEN' } })).ok(),
  ).toBeTruthy();
  const context = await browser.newContext({
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
  });
  const p = await context.newPage();
  await p.goto(`/s/${s.slug}`);
  await expect(p.getByText('F-A02.01-RH-025', { exact: true })).toBeVisible();
  await p.getByRole('button', { name: 'Siguiente', exact: true }).click();
  let answered = 0;
  for (let i = 0; i < 5; i++) {
    await expect(
      p.getByText(`SECCIÓN ${String(i + 2).padStart(2, '0')}`, { exact: true }),
    ).toBeVisible();
    const radios = p.getByRole('radio', { name: '5 Muy satisfecho', exact: true });
    const n = await radios.count();
    for (let j = 0; j < n; j++) await radios.nth(j).check();
    answered += n;
    if (i === 0) {
      await p.screenshot({ path: '.local/screenshots/matrix-mobile.png', fullPage: true });
      expect(
        await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBeTruthy();
    }
    await p.getByRole('button', { name: 'Siguiente', exact: true }).click();
  }
  expect(answered).toBe(21);
  await p.getByRole('button', { name: 'Enviar respuestas', exact: true }).click();
  await expect(p.getByRole('heading', { name: 'Tu respuesta fue registrada' })).toBeVisible();
  const result = await (await request.get(`/api/surveys/${s.id}/results`)).json();
  expect(result.responses).toHaveLength(1);
  expect(
    result.summary
      .flatMap((x: { questions: { type: string; average: number }[] }) => x.questions)
      .filter((q: { type: string }) => q.type === 'matrix')
      .map((q: { average: number }) => q.average),
  ).toEqual([5, 5, 5, 5, 5]);
  await context.close();
  await request.post('/api/auth/logout');
});
