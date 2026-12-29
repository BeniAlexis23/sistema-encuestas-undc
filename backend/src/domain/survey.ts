import { z } from 'zod';
export const optionSchema = z.object({
  id: z.string().min(1).max(80),
  label: z.string().trim().min(1).max(500),
});
export const questionSchema = z.object({
  id: z.string().min(1).max(80),
  title: z.string().trim().min(1).max(2000),
  type: z.enum(['short', 'long', 'single', 'multiple', 'select', 'scale', 'matrix']),
  required: z.boolean(),
  options: z.array(optionSchema).max(100).default([]),
  rows: z.array(optionSchema).max(100).default([]),
  min: z.number().int().min(0).max(10).default(1),
  max: z.number().int().min(1).max(10).default(5),
  minLabel: z.string().max(100).default(''),
  maxLabel: z.string().max(100).default(''),
});
export const definitionSchema = z
  .object({
    description: z.string().max(10000).default(''),
    thankYou: z.string().trim().min(1).max(1000).default('Muchas gracias por tu colaboración.'),
    anonymous: z.boolean().default(true),
    accessMode: z.enum(['OPEN', 'INVITE']).default('OPEN'),
    identityFields: z
      .array(z.enum(['name', 'email', 'document']))
      .min(1)
      .default(['name', 'email']),
    sections: z
      .array(
        z.object({
          id: z.string().min(1).max(80),
          title: z.string().trim().min(1).max(240),
          description: z.string().max(2000).default(''),
          questions: z.array(questionSchema).max(100),
        }),
      )
      .min(1)
      .max(40),
  })
  .superRefine((d, ctx) => {
    const ids = new Set<string>();
    for (const s of d.sections) {
      if (ids.has(s.id))
        ctx.addIssue({ code: 'custom', message: 'Hay identificadores repetidos.' });
      ids.add(s.id);
      for (const q of s.questions) {
        if (ids.has(q.id)) ctx.addIssue({ code: 'custom', message: 'Hay preguntas repetidas.' });
        ids.add(q.id);
        if (q.min >= q.max)
          ctx.addIssue({ code: 'custom', message: 'El máximo de escala debe superar al mínimo.' });
        if (['single', 'multiple', 'select', 'matrix'].includes(q.type) && q.options.length < 2)
          ctx.addIssue({ code: 'custom', message: 'Define al menos dos opciones.' });
        if (q.type === 'matrix' && !q.rows.length)
          ctx.addIssue({ code: 'custom', message: 'La matriz necesita filas.' });
        for (const list of [q.options, q.rows])
          if (new Set(list.map((x) => x.id)).size !== list.length)
            ctx.addIssue({ code: 'custom', message: 'Hay opciones o filas repetidas.' });
      }
    }
    if (!d.sections.some((s) => s.questions.length))
      ctx.addIssue({ code: 'custom', message: 'Agrega al menos una pregunta.' });
  });
export type Definition = z.infer<typeof definitionSchema>;
export type Question = z.infer<typeof questionSchema>;
export type Answers = Record<string, string | number | string[] | Record<string, string>>;
export type Identity = Partial<Record<'name' | 'email' | 'document', string>>;
export function validateAnswers(
  def: Definition,
  input: unknown,
): { answers: Answers; errors: Record<string, string> } {
  const data =
    typeof input === 'object' && input && !Array.isArray(input)
      ? (input as Record<string, unknown>)
      : {};
  const answers: Answers = {};
  const errors: Record<string, string> = {};
  for (const q of def.sections.flatMap((s) => s.questions)) {
    const value = data[q.id];
    if (
      value === undefined ||
      value === null ||
      value === '' ||
      (Array.isArray(value) && !value.length)
    ) {
      if (q.required) errors[q.id] = 'Esta pregunta es obligatoria.';
      continue;
    }
    const opts = new Set(q.options.map((o) => o.id));
    switch (q.type) {
      case 'short':
      case 'long':
        if (
          typeof value !== 'string' ||
          !value.trim() ||
          value.length > (q.type === 'short' ? 500 : 10000)
        )
          errors[q.id] = 'Ingresa un texto válido.';
        else answers[q.id] = value.trim();
        break;
      case 'single':
      case 'select':
        if (typeof value !== 'string' || !opts.has(value))
          errors[q.id] = 'Selecciona una opción válida.';
        else answers[q.id] = value;
        break;
      case 'multiple':
        if (
          !Array.isArray(value) ||
          value.some((x) => typeof x !== 'string' || !opts.has(x)) ||
          new Set(value).size !== value.length
        )
          errors[q.id] = 'Selecciona opciones válidas.';
        else answers[q.id] = value;
        break;
      case 'scale':
        if (typeof value !== 'number' || !Number.isInteger(value) || value < q.min || value > q.max)
          errors[q.id] = 'Selecciona un valor dentro de la escala.';
        else answers[q.id] = value;
        break;
      case 'matrix': {
        if (typeof value !== 'object' || Array.isArray(value)) {
          errors[q.id] = 'Completa la matriz.';
          break;
        }
        const v = value as Record<string, unknown>;
        const clean: Record<string, string> = {};
        for (const row of q.rows) {
          if (v[row.id] === undefined || v[row.id] === '') {
            if (q.required) errors[q.id] = 'Responde todas las filas.';
          } else if (typeof v[row.id] !== 'string' || !opts.has(v[row.id] as string))
            errors[q.id] = 'Selecciona valores válidos.';
          else clean[row.id] = v[row.id] as string;
        }
        if (Object.keys(clean).length) answers[q.id] = clean;
        break;
      }
    }
  }
  return { answers, errors };
}
export function validateIdentity(def: Definition, input: unknown): Identity | null {
  if (def.anonymous) return null;
  const schema = z.object({
    name: z.string().trim().min(2).max(160).optional(),
    email: z.email().max(190).optional(),
    document: z.string().trim().min(4).max(30).optional(),
  });
  const parsed = schema.safeParse(input);
  if (!parsed.success || def.identityFields.some((f) => !parsed.data[f]))
    throw new Error('Completa correctamente los datos de identificación.');
  return Object.fromEntries(def.identityFields.map((f) => [f, parsed.data[f]])) as Identity;
}
