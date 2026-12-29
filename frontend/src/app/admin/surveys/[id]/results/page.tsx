'use client';
import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Download,
  BarChart3,
  MessageSquare,
  ShieldCheck,
  Search,
  ChevronDown,
  RefreshCw,
  FileSpreadsheet,
} from 'lucide-react';
import { api, download } from '@/lib/api';
import type { Results, Question, Answers, QuestionSummary, ResponseData } from '@/lib/types';
import { dateLabel } from '@/lib/utils';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { StatusBadge, Badge } from '@/components/ui/badge';
import { Loading, ErrorBox, useToast } from '@/components/common';
function Bars({ data }: { data: { label: string; count: number; percentage: number }[] }) {
  return (
    <div className="mt-5 space-y-4">
      {data.map((d, i) => (
        <div key={i}>
          <div className="mb-1.5 flex justify-between gap-4 text-xs">
            <span className="leading-5 text-muted-foreground">{d.label}</span>
            <span className="shrink-0 font-medium">
              {d.count}{' '}
              <span className="ml-1 font-normal text-muted-foreground">({d.percentage} %)</span>
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-[#6c9a62]"
              style={{ width: `${d.percentage}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
function StatQuestion({ q }: { q: QuestionSummary }) {
  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h3 className="max-w-xl text-sm leading-6 font-semibold">{q.title}</h3>
        <Badge>{q.answered} respuestas válidas</Badge>
      </div>
      {q.average !== undefined && q.average !== null && (
        <p className="mt-4 text-sm text-muted-foreground">
          Promedio {q.type === 'matrix' ? 'de dimensión' : ''}:{' '}
          <strong className="text-xl text-primary">{q.average}</strong>
        </p>
      )}
      {q.distribution && <Bars data={q.distribution} />}{' '}
      {q.rows && (
        <div className="mt-5 space-y-3">
          {q.rows.map((row) => (
            <details key={row.id} className="rounded-lg border p-4">
              <summary className="cursor-pointer text-sm leading-6">
                <span>{row.label}</span>
                <span className="mt-2 block text-xs text-muted-foreground">
                  {row.answered} respuestas · Promedio:{' '}
                  <strong className="text-primary">{row.average ?? '—'}</strong>
                </span>
              </summary>
              <Bars data={row.distribution} />
            </details>
          ))}
        </div>
      )}
      {q.texts && (
        <div className="mt-4 max-h-96 space-y-2 overflow-y-auto">
          {q.texts.length ? (
            q.texts.map((t, i) => (
              <p
                key={i}
                className="rounded-lg bg-muted/70 p-3 text-sm leading-6 whitespace-pre-line"
              >
                {t}
              </p>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">Todavía no hay comentarios.</p>
          )}
        </div>
      )}
    </Card>
  );
}
function answerText(q: Question, value: Answers[string] | undefined) {
  if (value === undefined || value === '')
    return <span className="text-muted-foreground">Sin respuesta</span>;
  if (q.type === 'matrix')
    return (
      <div className="space-y-2">
        {q.rows.map((row) => (
          <div key={row.id} className="border-l-2 border-primary/20 pl-3">
            <p className="text-xs leading-5 text-muted-foreground">{row.label}</p>
            <p className="mt-1 text-sm">
              {q.options.find((o) => o.id === (value as Record<string, string>)[row.id])?.label ||
                'Sin respuesta'}
            </p>
          </div>
        ))}
      </div>
    );
  if (q.type === 'single' || q.type === 'select')
    return q.options.find((o) => o.id === value)?.label || String(value);
  if (q.type === 'multiple')
    return (value as string[]).map((v) => q.options.find((o) => o.id === v)?.label || v).join(', ');
  return String(value);
}
export default function ResultsPage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const [data, setData] = useState<Results | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'summary' | 'individual'>('summary');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const load = useCallback(async () => {
    setError('');
    try {
      const d = await api<Results>(`/surveys/${id}/results`);
      setData(d);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [id]);
  useEffect(() => {
    void load();
  }, [load]);
  async function exportFile() {
    setBusy(true);
    try {
      await download(`/surveys/${id}/export`, `encuesta-${data?.survey.slug}.xlsx`);
      toast('Archivo Excel descargado.');
    } catch (e) {
      toast((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  }
  if (!data)
    return error ? (
      <ErrorBox message={error} retry={load} />
    ) : (
      <Loading label="Preparando resultados…" />
    );
  const responses = data.responses.filter((r) =>
    JSON.stringify(r.identity || {})
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const chosen = data.responses.find((r) => r.id === selected) || responses[0];
  const qs = data.survey.definition.sections.flatMap((s) => s.questions);
  return (
    <>
      <Link
        href={`/admin/surveys/${id}`}
        className="mb-5 inline-flex items-center gap-2 text-xs text-muted-foreground"
      >
        <ArrowLeft className="size-3.5" />
        Volver a la encuesta
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <StatusBadge status={data.survey.status} />
          <h1 className="mt-3 text-2xl font-semibold tracking-tight">Resultados de la encuesta</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            {data.survey.title} · {data.survey.code || 'Sin código'}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="icon" aria-label="Actualizar resultados" onClick={load}>
            <RefreshCw />
          </Button>
          <Button disabled={busy || !data.responses.length} onClick={exportFile}>
            <Download />
            {busy ? 'Preparando…' : 'Exportar Excel'}
          </Button>
        </div>
      </div>
      {error && (
        <div className="mt-4">
          <ErrorBox message={error} />
        </div>
      )}
      <div className="mt-7 grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <MessageSquare className="mb-3 size-5 text-primary" />
          <p className="text-3xl font-semibold">{data.responses.length}</p>
          <p className="mt-2 text-xs text-muted-foreground">Respuestas recibidas</p>
        </Card>
        <Card className="p-5">
          <BarChart3 className="mb-3 size-5 text-primary" />
          <p className="text-3xl font-semibold">
            {qs.reduce((a, q) => a + (q.type === 'matrix' ? q.rows.length : 1), 0)}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">Preguntas y enunciados</p>
        </Card>
        <Card className="p-5">
          <ShieldCheck className="mb-3 size-5 text-primary" />
          <p className="text-lg font-semibold">
            {data.survey.definition.anonymous ? 'Anónima' : 'Identificada'}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">Configuración de identificación</p>
        </Card>
      </div>
      <div className="mt-7 flex gap-1 border-b">
        <button
          onClick={() => setTab('summary')}
          className={`flex items-center gap-2 border-b-2 px-4 py-4 text-sm font-medium ${tab === 'summary' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground'}`}
        >
          <BarChart3 className="size-4" />
          Resumen
        </button>
        <button
          onClick={() => setTab('individual')}
          className={`flex items-center gap-2 border-b-2 px-4 py-4 text-sm font-medium ${tab === 'individual' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground'}`}
        >
          <MessageSquare className="size-4" />
          Respuestas individuales
        </button>
      </div>
      {!data.responses.length ? (
        <Card className="mt-6 grid justify-items-center gap-3 px-6 py-16 text-center">
          <FileSpreadsheet className="size-9 text-primary/40" />
          <h2 className="text-lg font-semibold">Las primeras respuestas llegarán aquí</h2>
          <p className="max-w-sm text-sm leading-6 text-muted-foreground">
            Publica tu encuesta y comparte el enlace para comenzar a escuchar a los participantes.
          </p>
          <Button asChild variant="outline" className="mt-3">
            <Link href={`/admin/surveys/${id}`}>Ir a la encuesta</Link>
          </Button>
        </Card>
      ) : tab === 'summary' ? (
        <div className="mt-6 space-y-8">
          <p className="rounded-lg border bg-secondary/30 px-4 py-3 text-xs leading-6 text-muted-foreground">
            Los porcentajes usan las respuestas válidas de cada pregunta. En selección múltiple, una
            respuesta puede contar en varias opciones. Las omisiones se excluyen de los promedios.
          </p>
          {data.summary.map((s) => (
            <section key={s.id}>
              <h2 className="mb-4 text-base font-semibold">{s.title}</h2>
              <div className="space-y-4">
                {s.questions.map((q) => (
                  <StatQuestion key={q.id} q={q} />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="mt-6 grid items-start gap-5 lg:grid-cols-[260px_1fr]">
          <Card className="overflow-hidden">
            <div className="border-b p-4">
              <Input
                placeholder="Buscar participante…"
                aria-label="Buscar participante"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSelected(null);
                }}
                disabled={data.survey.definition.anonymous}
              />
              {data.survey.definition.anonymous && (
                <p className="mt-2 text-[11px] text-muted-foreground">
                  No se registraron identidades.
                </p>
              )}
            </div>
            <div className="max-h-[600px] overflow-y-auto">
              {responses.map((r, i) => (
                <button
                  key={r.id}
                  onClick={() => setSelected(r.id)}
                  className={`w-full border-b p-4 text-left last:border-b-0 ${chosen?.id === r.id ? 'bg-secondary' : 'hover:bg-muted'}`}
                >
                  <p className="truncate text-sm font-medium">
                    {r.identity?.name ||
                      r.identity?.email ||
                      `Respuesta ${data.responses.length - data.responses.indexOf(r)}`}
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {dateLabel(r.created_at)} · UTC
                  </p>
                </button>
              ))}
              {!responses.length && (
                <p className="p-4 text-xs text-muted-foreground">Sin coincidencias.</p>
              )}
            </div>
          </Card>
          {chosen ? (
            <Card className="p-6">
              <div className="mb-6 border-b pb-5">
                <h2 className="text-base font-semibold">Detalle de la respuesta</h2>
                <p className="mt-2 text-xs text-muted-foreground">
                  Recibida: {chosen.created_at} UTC
                </p>
                {chosen.identity && (
                  <dl className="mt-4 grid gap-2 text-sm">
                    {Object.entries(chosen.identity).map(([k, v]) => (
                      <div key={k}>
                        <dt className="inline text-muted-foreground">
                          {{ name: 'Nombre', email: 'Correo', document: 'Documento' }[k] || k}:{' '}
                        </dt>
                        <dd className="inline">{v}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
              <div className="space-y-6">
                {qs.map((q) => (
                  <div key={q.id}>
                    <h3 className="mb-2 text-sm leading-6 font-semibold">{q.title}</h3>
                    <div className="text-sm leading-6 whitespace-pre-line">
                      {answerText(q, chosen.answers[q.id])}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          ) : null}
        </div>
      )}
    </>
  );
}
