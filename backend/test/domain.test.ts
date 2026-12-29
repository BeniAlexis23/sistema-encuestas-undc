import { test } from 'node:test';
import assert from 'node:assert/strict';
import { definitionSchema, validateAnswers, validateIdentity } from '../src/domain/survey.js';
import { climateTemplate } from '../src/domain/template.js';
import { summarize } from '../src/domain/results.js';
const definition = definitionSchema.parse({
  sections: [
    {
      id: 's',
      title: 'Sección',
      questions: [
        { id: 'scale', title: 'Recomienda', type: 'scale', required: false, min: 0, max: 10 },
        {
          id: 'multi',
          title: 'Opciones',
          type: 'multiple',
          required: true,
          options: [
            { id: 'a', label: 'A' },
            { id: 'b', label: 'B' },
          ],
        },
        {
          id: 'matrix',
          title: 'Dimensión',
          type: 'matrix',
          required: true,
          options: [
            { id: '1', label: '1 Bajo' },
            { id: '5', label: '5 Alto' },
          ],
          rows: [
            { id: 'r1', label: 'Fila uno' },
            { id: 'r2', label: 'Fila dos' },
          ],
        },
      ],
    },
  ],
});
test('validación: escala cero válida; matriz incompleta, opción falsa y duplicados rechazados', () => {
  const a = validateAnswers(definition, {
    scale: 0,
    multi: ['a'],
    matrix: { r1: '1', r2: '5' },
    extra: 'ignorado',
  });
  assert.deepEqual(a.errors, {});
  assert.equal(a.answers.scale, 0);
  assert.equal(a.answers.extra, undefined);
  const b = validateAnswers(definition, { scale: 11, multi: ['a', 'a'], matrix: { r1: 'no' } });
  assert.deepEqual(Object.keys(b.errors).sort(), ['matrix', 'multi', 'scale']);
});
test('anonimato descarta identidad y encuestas identificadas exigen campos configurados', () => {
  assert.equal(
    validateIdentity(definition, { name: 'Persona', email: 'personal@example.org' }),
    null,
  );
  assert.throws(() => validateIdentity({ ...definition, anonymous: false }, { name: 'Persona' }));
  assert.deepEqual(
    validateIdentity(
      { ...definition, anonymous: false, identityFields: ['name'] },
      { name: 'Persona', email: 'extra@example.org' },
    ),
    { name: 'Persona' },
  );
});
test('resultados: omisiones no son ceros; múltiple cuenta personas; media de dimensión usa celdas válidas', () => {
  const d = structuredClone(definition);
  d.sections[0].questions.forEach((q) => (q.required = false));
  const result = summarize(d, [
    {
      id: '1',
      identity: null,
      created_at: '',
      answers: { scale: 0, multi: ['a', 'b'], matrix: { r1: '1', r2: '5' } },
    },
    {
      id: '2',
      identity: null,
      created_at: '',
      answers: { scale: 10, multi: ['a'], matrix: { r1: '5' } },
    },
    { id: '3', identity: null, created_at: '', answers: {} },
  ]);
  const [s, m, matrix] = result[0].questions;
  assert.ok('average' in s);
  assert.equal(s.average, 5);
  assert.equal(s.answered, 2);
  assert.ok('distribution' in m);
  assert.deepEqual(
    m.distribution.map((x) => x.percentage),
    [100, 50],
  );
  assert.ok('rows' in matrix);
  assert.equal(matrix.average, 3.67);
  assert.deepEqual(
    matrix.rows.map((r) => r.answered),
    [2, 1],
  );
});
test('plantilla conserva código, metadatos, 21 enunciados y opciones demográficas originales', () => {
  const t = climateTemplate();
  assert.equal(t.code, 'F-A02.01-RH-025');
  assert.equal(t.version, '02');
  assert.equal(t.approvalDate, '2024-06-06');
  const qs = t.definition.sections.flatMap((s) => s.questions);
  assert.equal(qs.filter((q) => q.type === 'matrix').flatMap((q) => q.rows).length, 21);
  assert.equal(qs.filter((q) => q.type === 'long').length, 3);
  assert.equal(qs.find((q) => q.type === 'scale')?.min, 0);
  assert.ok(qs[1].options.some((o) => o.label === 'Más de 6 años'));
  assert.ok(qs[2].options.some((o) => o.label === 'De 55 años a más'));
});
