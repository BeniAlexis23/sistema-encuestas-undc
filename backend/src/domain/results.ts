import type { Definition, Answers, Question } from './survey.js';
export type ResponseData = {
  id: string;
  answers: Answers;
  identity: Record<string, string> | null;
  created_at: string;
};
function distribution(labels: { id: string; label: string }[], values: string[]) {
  return labels.map((o) => ({
    label: o.label,
    count: values.filter((v) => v === o.id).length,
    percentage: values.length
      ? Math.round((values.filter((v) => v === o.id).length / values.length) * 1000) / 10
      : 0,
  }));
}
function average(values: number[]) {
  return values.length
    ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 100) / 100
    : null;
}
export function summarize(def: Definition, responses: ResponseData[]) {
  return def.sections.map((section) => ({
    id: section.id,
    title: section.title,
    questions: section.questions.map((q) => {
      const values = responses
        .map((r) => r.answers[q.id])
        .filter((v) => v !== undefined && v !== null && v !== '');
      const base = { id: q.id, title: q.title, type: q.type, answered: values.length };
      if (q.type === 'matrix') {
        const optionValues = new Map(
          q.options.map((option) => [option.id, Number(option.label.split(' ')[0])]),
        );
        const isNumericScale = Array.from(optionValues.values()).every(Number.isFinite);
        const rows = q.rows.map((row) => {
          const vals = values.map((v) => (v as Record<string, string>)[row.id]).filter(Boolean);
          const nums = isNumericScale
            ? vals.map((v) => optionValues.get(v)!).filter(Number.isFinite)
            : [];
          return {
            ...row,
            answered: vals.length,
            distribution: distribution(q.options, vals),
            average: average(nums),
          };
        });
        const numeric = isNumericScale
          ? values
              .flatMap((v) => Object.values(v as Record<string, string>))
              .map((v) => optionValues.get(v)!)
              .filter(Number.isFinite)
          : [];
        return { ...base, rows, average: average(numeric) };
      }
      if (q.type === 'scale')
        return {
          ...base,
          average: average(values as number[]),
          distribution: distribution(
            Array.from({ length: q.max - q.min + 1 }, (_, i) => ({
              id: String(i + q.min),
              label: String(i + q.min),
            })),
            values.map(String),
          ),
        };
      if (['single', 'select'].includes(q.type))
        return { ...base, distribution: distribution(q.options, values as string[]) };
      if (q.type === 'multiple')
        return {
          ...base,
          distribution: q.options.map((o) => {
            const count = values.filter((v) => (v as string[]).includes(o.id)).length;
            return {
              label: o.label,
              count,
              percentage: values.length ? Math.round((count / values.length) * 1000) / 10 : 0,
            };
          }),
        };
      return { ...base, texts: values as string[] };
    }),
  }));
}
export function answerLabel(q: Question, value: unknown): string | number {
  if (value === undefined || value === null) return '';
  if (q.type === 'multiple')
    return (value as string[]).map((v) => q.options.find((o) => o.id === v)?.label || v).join('; ');
  if (q.type === 'single' || q.type === 'select')
    return q.options.find((o) => o.id === value)?.label || String(value);
  return typeof value === 'number' ? value : String(value);
}
