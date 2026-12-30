'use client';
import { useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Send, ShieldCheck, Eye, Loader2 } from 'lucide-react';
import type { Survey, Question, Answers } from '@/lib/types';
import { dateLabel, uid } from '@/lib/utils';
import { api, jsonBody, ApiError } from '@/lib/api';
import { Brand } from './brand';
import { Button } from './ui/button';
import { Input, Textarea, Select } from './ui/input';
import { Card } from './ui/card';
import { ErrorBox, Field } from './common';
function QuestionInput({
  question: q,
  value,
  onChange,
}: {
  question: Question;
  value: Answers[string] | undefined;
  onChange: (v: Answers[string]) => void;
}) {
  const name = `q-${q.id}`;
  if (q.type === 'short')
    return (
      <Input
        aria-label={q.title}
        required={q.required}
        maxLength={500}
        placeholder="Escribe tu respuesta"
        value={String(value ?? '')}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  if (q.type === 'long')
    return (
      <Textarea
        aria-label={q.title}
        required={q.required}
        maxLength={10000}
        placeholder="Comparte tu respuesta…"
        rows={4}
        value={String(value ?? '')}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  if (q.type === 'select')
    return (
      <Select
        aria-label={q.title}
        required={q.required}
        value={String(value ?? '')}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">Selecciona una opción</option>
        {q.options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </Select>
    );
  if (q.type === 'single' || q.type === 'multiple')
    return (
      <div className="grid gap-2 sm:grid-cols-2">
        {q.options.map((o) => {
          const checked =
            q.type === 'single' ? value === o.id : Array.isArray(value) && value.includes(o.id);
          return (
            <label
              key={o.id}
              className={`flex cursor-pointer items-start gap-3 rounded-lg border px-4 py-3.5 text-sm transition-colors ${checked ? 'border-primary bg-secondary/50' : 'hover:border-primary/40'}`}
            >
              <input
                className="mt-0.5 size-4 shrink-0"
                type={q.type === 'single' ? 'radio' : 'checkbox'}
                name={name}
                required={q.type === 'single' && q.required}
                checked={checked}
                onChange={() =>
                  q.type === 'single'
                    ? onChange(o.id)
                    : onChange(
                        checked
                          ? (Array.isArray(value) ? value : []).filter((v) => v !== o.id)
                          : [...(Array.isArray(value) ? value : []), o.id],
                      )
                }
              />
              {o.label}
            </label>
          );
        })}
      </div>
    );
  if (q.type === 'scale')
    return (
      <div>
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: Math.max(0, q.max - q.min + 1) }, (_, i) => i + q.min).map((n) => (
            <label
              key={n}
              className={`relative flex h-12 min-w-10 flex-1 cursor-pointer items-center justify-center rounded-lg border text-sm font-semibold focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 ${value === n ? 'border-primary bg-primary text-white' : 'hover:bg-secondary'}`}
            >
              <input
                className="absolute inset-0 cursor-pointer opacity-0"
                type="radio"
                name={name}
                required={q.required}
                aria-label={`${n}`}
                checked={value === n}
                onChange={() => onChange(n)}
              />
              <span>{n}</span>
            </label>
          ))}
        </div>
        <div className="mt-3 flex justify-between gap-4 text-xs text-muted-foreground">
          <span>{q.minLabel || q.min}</span>
          <span>{q.maxLabel || q.max}</span>
        </div>
      </div>
    );
  const matrix = (
    value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  ) as Record<string, string>;
  return (
    <div className="space-y-3">
      {q.rows.map((row) => (
        <fieldset key={row.id} className="rounded-lg border bg-[#fafbf9] p-4">
          <legend className="sr-only">{row.label}</legend>
          <p aria-hidden="true" className="mb-3 text-sm leading-6 font-medium">
            {row.label}
          </p>
          <div className="mt-1 grid gap-2 sm:grid-cols-5">
            {q.options.map((o) => (
              <label
                key={o.id}
                className={`flex cursor-pointer items-center gap-2 rounded-lg border bg-white p-2.5 text-xs leading-4 ${matrix[row.id] === o.id ? 'border-primary bg-secondary/60 text-primary' : 'hover:border-primary/40'}`}
              >
                <input
                  className="size-4 shrink-0"
                  type="radio"
                  required={q.required}
                  name={`${name}-${row.id}`}
                  checked={matrix[row.id] === o.id}
                  onChange={() => onChange({ ...matrix, [row.id]: o.id })}
                />
                {o.label}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}
function SurveyHeader({ survey }: { survey: Survey }) {
  return (
    <header className="@container mb-5">
      <div className="flex flex-col gap-4 @min-[620px]:flex-row @min-[620px]:items-center @min-[620px]:justify-between">
        <Brand institutional />
        <dl className="grid grid-cols-[minmax(0,1fr)_27%] grid-rows-[auto_auto] items-center rounded-xl border border-primary/15! bg-[#c5e0b3] py-2 text-xs leading-5 text-[#1c452b] shadow-xs [overflow-wrap:anywhere] @min-[620px]:w-[322px] @min-[620px]:shrink-0">
          <div className="flex flex-wrap gap-x-1.5 px-3 @min-[380px]:px-4">
            <dt>Código:</dt>
            <dd className="font-bold">{survey.code || 'Pendiente'}</dd>
          </div>
          <div className="col-start-1 row-start-2 flex flex-wrap gap-x-1.5 px-3 @min-[380px]:px-4">
            <dt>Fecha de aprobación:</dt>
            <dd className="font-semibold">
              {survey.approval_date ? dateLabel(survey.approval_date) : '—'}
            </dd>
          </div>
          <div className="col-start-2 row-span-2 row-start-1 border-l border-primary/25! px-1 text-center">
            <dt>Versión</dt>
            <dd className="text-sm font-bold">{survey.version || '—'}</dd>
          </div>
        </dl>
      </div>
    </header>
  );
}

function SurveyIntroduction({ survey }: { survey: Survey }) {
  const description = survey.definition.description.trim();
  const audience = 'PARA EL PERSONAL ADMINISTRATIVO DE LA UNIVERSIDAD NACIONAL DE CAÑETE';
  const greeting = 'ESTIMADO (A) COLABORADOR(A) DE LA UNDC:';
  const hasAudience = description.split('\n', 1)[0].trim() === audience;
  const intro = hasAudience ? description.slice(audience.length).trim() : description;
  const hasGreeting = intro.startsWith(greeting);
  const message = hasGreeting ? intro.slice(greeting.length).trimStart() : intro;
  return (
    <div className="mb-5 [overflow-wrap:anywhere]">
      <h1 className="text-2xl leading-tight font-bold tracking-tight text-balance sm:text-[30px]">
        {survey.title}
      </h1>
      {hasAudience && (
        <p className="mt-2 text-sm leading-6 font-medium text-primary sm:text-base">
          Para el personal administrativo de la Universidad Nacional de Cañete
        </p>
      )}
      {intro && (
        <p className="mt-5 border-t pt-5 text-sm leading-6 whitespace-pre-line text-[#495850]">
          {hasGreeting && (
            <strong className="mb-1 block text-foreground">
              Estimado (a) colaborador(a) de la UNDC:
            </strong>
          )}
          {hasGreeting ? message.charAt(0).toUpperCase() + message.slice(1) : message}
        </p>
      )}
    </div>
  );
}
export function SurveyForm({
  survey,
  preview = false,
  invitation,
}: {
  survey: Survey;
  preview?: boolean;
  invitation?: string;
}) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [identity, setIdentity] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submissionKey] = useState(() => uid());
  const def = survey.definition;
  const section = def.sections[step];
  const total = def.sections.length;
  function scrollTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function validateCurrent() {
    const next: Record<string, string> = {};
    for (const q of section.questions) {
      const v = answers[q.id];
      if (
        q.required &&
        (v === undefined ||
          v === '' ||
          (Array.isArray(v) && !v.length) ||
          (q.type === 'matrix' && q.rows.some((r) => !(v as Record<string, string>)?.[r.id])))
      )
        next[q.id] = 'Esta pregunta es obligatoria.';
    }
    setErrors(next);
    return !Object.keys(next).length;
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!validateCurrent()) return;
    if (step < total - 1) {
      setStep(step + 1);
      scrollTop();
      return;
    }
    if (preview) {
      setDone(true);
      scrollTop();
      return;
    }
    setBusy(true);
    setError('');
    try {
      let browserId: string | null = null;
      try {
        browserId = localStorage.getItem('undc_browser');
      } catch {}
      if (!browserId || !/^[\da-f-]{36}$/.test(browserId)) {
        browserId = uid();
        try {
          localStorage.setItem('undc_browser', browserId);
        } catch {}
      }
      await api(`/public/${survey.slug}/responses`, {
        method: 'POST',
        body: jsonBody({
          submissionKey,
          browserId,
          invitation,
          answers,
          ...(!def.anonymous ? { identity } : {}),
        }),
      });
      setDone(true);
      scrollTop();
    } catch (e) {
      setError((e as Error).message);
      if (e instanceof ApiError && e.details) {
        setErrors(e.details);
        const index = def.sections.findIndex((s) => s.questions.some((q) => e.details?.[q.id]));
        if (index >= 0) setStep(index);
      } else if (!def.anonymous) setStep(0);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      {preview && (
        <div className="mb-5 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <Eye className="size-4" />
          Vista previa · Los envíos no se guardan.
        </div>
      )}
      <SurveyHeader survey={survey} />
      {done ? (
        <Card className="border-t-4 border-t-primary px-6 py-16 text-center">
          <div className="mx-auto mb-6 flex size-16 items-center justify-center rounded-full bg-secondary">
            <CheckCircle2 className="size-8 text-primary" />
          </div>
          <h1 className="text-2xl font-semibold">
            {preview ? 'Vista previa completada' : 'Tu respuesta fue registrada'}
          </h1>
          <p className="mx-auto mt-4 max-w-lg text-sm leading-7 whitespace-pre-line text-muted-foreground">
            {def.thankYou}
          </p>
          {preview && (
            <Button
              className="mt-6"
              variant="outline"
              onClick={() => {
                setDone(false);
                setStep(0);
              }}
            >
              Volver al inicio
            </Button>
          )}
        </Card>
      ) : (
        <>
          <Card className="overflow-hidden border-t-4 border-t-primary!">
            <div className="p-5 sm:p-8">
              <SurveyIntroduction survey={survey} />
              <div className="flex items-start gap-2 rounded-lg bg-secondary/60 p-3 text-xs leading-5 text-primary">
                <ShieldCheck className="mt-0.5 size-4 shrink-0" />
                <span>
                  {def.anonymous
                    ? 'Esta encuesta es anónima. No solicitamos tu identidad. Evita incluir nombres o datos personales en los comentarios.'
                    : 'Esta encuesta registra los datos de identificación indicados. La oficina responsable podrá consultarlos junto con tus respuestas.'}
                </span>
              </div>
            </div>
            <div className="border-t bg-[#fafbf9] px-6 py-4 sm:px-8">
              <div className="mb-2 flex justify-between text-[11px] text-muted-foreground">
                <span>
                  Sección {step + 1} de {total}
                </span>
                <span>{Math.round(((step + 1) / total) * 100)} % del recorrido</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-border">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${((step + 1) / total) * 100}%` }}
                />
              </div>
            </div>
          </Card>
          <form onSubmit={submit} className="mt-5 space-y-5">
            {error && <ErrorBox message={error} />}
            <Card className="p-6 sm:p-8">
              <div className="mb-7">
                <p className="mb-2 text-[10px] font-bold tracking-widest text-primary">
                  SECCIÓN {String(step + 1).padStart(2, '0')}
                </p>
                <h2 className="text-lg font-semibold">{section.title}</h2>
                {section.description && (
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    {section.description}
                  </p>
                )}
                <p className="mt-3 text-xs text-muted-foreground">
                  Las preguntas marcadas con <span className="text-red-600">*</span> son
                  obligatorias.
                </p>
              </div>
              {!def.anonymous && step === 0 && (
                <div className="mb-8 space-y-4 rounded-xl border bg-muted/30 p-5">
                  <h3 className="text-sm font-semibold">Datos de identificación</h3>
                  {def.identityFields.map((f) => (
                    <Field
                      key={f}
                      label={`${{ name: 'Nombre completo', email: 'Correo electrónico', document: 'Documento de identidad' }[f]} *`}
                    >
                      <Input
                        type={f === 'email' ? 'email' : 'text'}
                        required
                        minLength={f === 'document' ? 4 : f === 'name' ? 2 : undefined}
                        maxLength={f === 'document' ? 30 : f === 'name' ? 160 : 190}
                        autoComplete={f === 'name' ? 'name' : f === 'email' ? 'email' : 'off'}
                        value={identity[f] || ''}
                        onChange={(e) => setIdentity({ ...identity, [f]: e.target.value })}
                      />
                    </Field>
                  ))}
                </div>
              )}
              <div className="space-y-8">
                {section.questions.map((q, index) => (
                  <fieldset key={q.id} className="min-w-0">
                    <legend className="mb-4 text-sm leading-6 font-semibold">
                      {index + 1}. {q.title} {q.required && <span className="text-red-600">*</span>}
                    </legend>
                    <QuestionInput
                      question={q}
                      value={answers[q.id]}
                      onChange={(v) => {
                        setAnswers((a) => ({ ...a, [q.id]: v }));
                        setErrors((e) => ({ ...e, [q.id]: '' }));
                      }}
                    />
                    {errors[q.id] && (
                      <p className="mt-2 text-xs text-red-700" role="alert">
                        {errors[q.id]}
                      </p>
                    )}
                  </fieldset>
                ))}
              </div>
            </Card>
            <div className="flex items-center justify-between gap-3">
              <Button
                variant="outline"
                disabled={step === 0 || busy}
                onClick={() => {
                  setStep(step - 1);
                  scrollTop();
                }}
              >
                <ArrowLeft />
                Anterior
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? <Loader2 className="animate-spin" /> : step === total - 1 ? <Send /> : null}
                {busy
                  ? 'Enviando…'
                  : step === total - 1
                    ? preview
                      ? 'Finalizar vista previa'
                      : 'Enviar respuestas'
                    : 'Siguiente'}
                {step < total - 1 && <ArrowRight />}
              </Button>
            </div>
          </form>
        </>
      )}
      <footer className="mt-8 text-center text-[11px] leading-6 text-muted-foreground">
        Universidad Nacional de Cañete
        <br />
        Nunca compartas contraseñas a través de una encuesta.
      </footer>
    </div>
  );
}
