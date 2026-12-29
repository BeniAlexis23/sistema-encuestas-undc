'use client';
import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Save,
  Eye,
  Plus,
  Send,
  Link2,
  Settings2,
  ClipboardList,
  BarChart3,
  LockKeyhole,
  Copy,
  Archive,
  Pause,
  Play,
  ArrowUp,
  ArrowDown,
  Trash2,
  Download,
  ExternalLink,
  Loader2,
  Check,
  Users,
  ShieldCheck,
} from 'lucide-react';
import type { Survey, Question, Definition } from '@/lib/types';
import { api, jsonBody } from '@/lib/api';
import { uid, copyText } from '@/lib/utils';
import { QuestionEditor } from '@/components/question-editor';
import { SurveyForm } from '@/components/survey-form';
import { Loading, ErrorBox, Field, useToast } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Input, Textarea, Select } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/badge';
const newQuestion = (): Question => ({
  id: uid(),
  title: 'Nueva pregunta',
  type: 'short',
  required: false,
  options: [],
  rows: [],
  min: 1,
  max: 5,
  minLabel: '',
  maxLabel: '',
});
export default function Editor() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const [survey, setSurvey] = useState<Survey | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [tab, setTab] = useState<'editor' | 'settings' | 'share'>('editor');
  const [section, setSection] = useState(0);
  const [preview, setPreview] = useState(false);
  const [count, setCount] = useState(10);
  const [links, setLinks] = useState<string[]>([]);
  const [counts, setCounts] = useState<{ total: number; used: number } | null>(null);
  const load = useCallback(async () => {
    setSurvey(null);
    setLinks([]);
    setCounts(null);
    setSection(0);
    setTab('editor');
    try {
      const d = await api<{ survey: Survey }>(`/surveys/${id}`);
      setSurvey(d.survey);
      setError('');
      setDirty(false);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [id]);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);
  useEffect(() => {
    if (tab === 'share' && survey?.published_at && survey.definition.accessMode === 'INVITE')
      api<{ counts: { total: number; used: number } }>(`/surveys/${id}/invitations`)
        .then((d) => setCounts(d.counts))
        .catch((e) => toast(e.message, true));
  }, [tab, survey?.published_at, survey?.definition.accessMode, id, toast]);
  const locked = !!survey?.published_at || survey?.status !== 'DRAFT';
  function patch(value: Partial<Survey>) {
    setSurvey((s) => (s ? { ...s, ...value } : s));
    setDirty(true);
  }
  function definition(value: Partial<Definition>) {
    if (survey) patch({ definition: { ...survey.definition, ...value } });
  }
  function changeSection(value: Partial<Definition['sections'][number]>) {
    if (survey)
      definition({
        sections: survey.definition.sections.map((s, i) =>
          i === section ? { ...s, ...value } : s,
        ),
      });
  }
  function reorderQuestion(index: number, delta: number) {
    if (!survey) return;
    const questions = [...survey.definition.sections[section].questions];
    [questions[index], questions[index + delta]] = [questions[index + delta], questions[index]];
    changeSection({ questions });
  }
  function moveSection(delta: number) {
    if (!survey) return;
    const sections = [...survey.definition.sections];
    [sections[section], sections[section + delta]] = [sections[section + delta], sections[section]];
    definition({ sections });
    setSection(section + delta);
  }
  async function save(announce = true) {
    if (!survey) return;
    const d = await api<{ survey: Survey }>(`/surveys/${id}`, {
      method: 'PUT',
      body: jsonBody({
        title: survey.title,
        code: survey.code,
        version: survey.version,
        approvalDate: survey.approval_date,
        definition: survey.definition,
      }),
    });
    setSurvey(d.survey);
    setDirty(false);
    if (announce) toast('Borrador guardado.');
  }
  async function perform(fn: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
      toast((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  }
  async function status(value: 'OPEN' | 'CLOSED' | 'ARCHIVED') {
    if (
      value === 'ARCHIVED' &&
      !window.confirm(
        '¿Archivar esta encuesta? Se cerrará la recepción y se conservarán sus resultados.',
      )
    )
      return;
    await perform(async () => {
      if (survey?.status === 'DRAFT' && value === 'OPEN') await save(false);
      const d = await api<{ survey: Survey }>(`/surveys/${id}/status`, {
        method: 'POST',
        body: jsonBody({ status: value }),
      });
      setSurvey(d.survey);
      setDirty(false);
      toast(
        value === 'OPEN'
          ? 'La encuesta está recibiendo respuestas.'
          : value === 'CLOSED'
            ? 'Recepción de respuestas cerrada.'
            : 'Encuesta archivada.',
      );
      if (value === 'OPEN') setTab('share');
    });
  }
  async function duplicate() {
    await perform(async () => {
      const d = await api<{ survey: Survey }>(`/surveys/${id}/duplicate`, { method: 'POST' });
      router.push(`/admin/surveys/${d.survey.id}`);
      setSection(0);
      toast('Copia creada. Registra su versión y fecha antes de publicar.');
    });
  }
  async function generate() {
    await perform(async () => {
      const d = await api<{ invitations: { path: string }[] }>(`/surveys/${id}/invitations`, {
        method: 'POST',
        body: jsonBody({ count }),
      });
      setLinks(d.invitations.map((i) => window.location.origin + i.path));
      const result = await api<{ counts: { total: number; used: number } }>(
        `/surveys/${id}/invitations`,
      );
      setCounts(result.counts);
      toast('Enlaces generados. Cópialos o descárgalos ahora.');
    });
  }
  async function copy(value: string) {
    try {
      await copyText(value);
      toast('Enlace copiado.');
    } catch (e) {
      toast((e as Error).message, true);
    }
  }
  function downloadLinks() {
    const blob = new Blob([links.join('\r\n')], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `invitaciones-${survey?.slug}.txt`;
    a.click();
    URL.revokeObjectURL(a.href);
  }
  if (!survey)
    return error ? (
      <ErrorBox message={error} retry={load} />
    ) : (
      <Loading label="Abriendo encuesta…" />
    );
  if (preview)
    return (
      <>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button variant="outline" onClick={() => setPreview(false)}>
            <ArrowLeft />
            Volver al editor
          </Button>
          <p className="text-xs text-muted-foreground">Vista previa del formulario actual</p>
        </div>
        <SurveyForm key={id} survey={survey} preview />
      </>
    );
  const selected = survey.definition.sections[section] || survey.definition.sections[0];
  const publicLink =
    typeof window === 'undefined' ? '' : `${window.location.origin}/s/${survey.slug}`;
  return (
    <>
      <Link
        href="/admin"
        className="mb-5 inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-primary"
      >
        <ArrowLeft className="size-3.5" />
        Todas las encuestas
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="mb-2 flex items-center gap-2">
            <StatusBadge status={survey.status} />
            <span className="text-[11px] text-muted-foreground">
              {dirty ? 'Cambios sin guardar' : 'Cambios guardados'}
            </span>
          </div>
          <h1 className="max-w-2xl text-2xl leading-tight font-semibold tracking-tight">
            {survey.title}
          </h1>
          <p className="mt-2 text-xs text-muted-foreground">
            {survey.code || 'Código institucional pendiente'} ·{' '}
            {locked
              ? 'Edición protegida después de publicar'
              : 'Prepara tu encuesta antes de compartirla'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setPreview(true)}>
            <Eye />
            Vista previa
          </Button>
          {!locked && (
            <Button variant="outline" disabled={busy} onClick={() => perform(() => save())}>
              {busy ? <Loader2 className="animate-spin" /> : <Save />}Guardar
            </Button>
          )}
          {survey.status === 'DRAFT' && (
            <Button disabled={busy} onClick={() => status('OPEN')}>
              <Send />
              Publicar encuesta
            </Button>
          )}
          {survey.status === 'OPEN' && (
            <Button variant="outline" disabled={busy} onClick={() => status('CLOSED')}>
              <Pause />
              Cerrar recepción
            </Button>
          )}
          {survey.status === 'CLOSED' && (
            <Button disabled={busy} onClick={() => status('OPEN')}>
              <Play />
              Reabrir recepción
            </Button>
          )}
        </div>
      </div>
      {error && (
        <div className="mt-5">
          <ErrorBox message={error} />
        </div>
      )}
      <div className="mt-7 flex gap-1 overflow-x-auto border-b">
        {(
          [
            { id: 'editor', label: 'Preguntas', icon: ClipboardList },
            { id: 'settings', label: 'Configuración', icon: Settings2 },
            { id: 'share', label: 'Compartir', icon: Link2 },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex shrink-0 items-center gap-2 border-b-2 px-4 py-4 text-sm font-medium ${tab === t.id ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-primary'}`}
          >
            <t.icon className="size-4" />
            {t.label}
          </button>
        ))}
        <Link
          href={`/admin/surveys/${id}/results`}
          className="flex shrink-0 items-center gap-2 border-b-2 border-transparent px-4 py-4 text-sm font-medium text-muted-foreground hover:text-primary"
        >
          <BarChart3 className="size-4" />
          Resultados
        </Link>
      </div>
      {locked && tab !== 'share' && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-secondary/50 px-4 py-3">
          <p className="flex items-center gap-2 text-xs leading-5 text-primary">
            <LockKeyhole className="size-4 shrink-0" />
            Las preguntas se conservan para proteger los resultados. Duplica la encuesta para hacer
            cambios.
          </p>
          <Button variant="outline" size="sm" disabled={busy} onClick={duplicate}>
            <Copy />
            Duplicar encuesta
          </Button>
        </div>
      )}
      {tab === 'editor' && (
        <div className="mt-6 grid items-start gap-6 xl:grid-cols-[230px_1fr]">
          <aside className="space-y-3 xl:sticky xl:top-5">
            <p className="px-1 text-[10px] font-bold tracking-widest text-muted-foreground">
              SECCIONES DEL FORMULARIO
            </p>
            <div className="space-y-1">
              {survey.definition.sections.map((s, i) => (
                <button
                  key={s.id}
                  onClick={() => setSection(i)}
                  className={`flex w-full items-start gap-2 rounded-lg px-3 py-3 text-left text-xs leading-5 ${section === i ? 'bg-secondary font-semibold text-primary' : 'text-muted-foreground hover:bg-muted'}`}
                >
                  <span
                    className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded text-[10px] ${section === i ? 'bg-primary text-white' : 'bg-white'}`}
                  >
                    {i + 1}
                  </span>
                  <span>
                    {s.title}
                    <span className="block text-[10px] font-normal text-muted-foreground">
                      {s.questions.length} preguntas
                    </span>
                  </span>
                </button>
              ))}
            </div>
            {!locked && (
              <Button
                className="w-full justify-start"
                variant="outline"
                size="sm"
                onClick={() => {
                  definition({
                    sections: [
                      ...survey.definition.sections,
                      { id: uid(), title: 'Nueva sección', description: '', questions: [] },
                    ],
                  });
                  setSection(survey.definition.sections.length);
                }}
              >
                <Plus />
                Agregar sección
              </Button>
            )}
          </aside>
          <div className="space-y-5">
            <fieldset disabled={locked} className="space-y-4 rounded-xl border bg-white p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-semibold text-primary">SECCIÓN {section + 1}</p>
                <div className="flex gap-1">
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Subir sección"
                    disabled={locked || section === 0}
                    onClick={() => moveSection(-1)}
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Bajar sección"
                    disabled={locked || section >= survey.definition.sections.length - 1}
                    onClick={() => moveSection(1)}
                  >
                    <ArrowDown />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Eliminar sección"
                    disabled={locked || survey.definition.sections.length === 1}
                    onClick={() => {
                      if (window.confirm('¿Eliminar esta sección y sus preguntas del borrador?')) {
                        definition({
                          sections: survey.definition.sections.filter((_, i) => i !== section),
                        });
                        setSection(Math.max(0, section - 1));
                      }
                    }}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>
              <Field label="Título de la sección">
                <Input
                  maxLength={240}
                  value={selected.title}
                  onChange={(e) => changeSection({ title: e.target.value })}
                />
              </Field>
              <Field label="Descripción o instrucciones">
                <Textarea
                  maxLength={2000}
                  className="min-h-16"
                  value={selected.description}
                  onChange={(e) => changeSection({ description: e.target.value })}
                />
              </Field>
            </fieldset>
            {selected.questions.map((q, index) => (
              <QuestionEditor
                key={q.id}
                question={q}
                index={index}
                count={selected.questions.length}
                locked={locked}
                onChange={(value) =>
                  changeSection({
                    questions: selected.questions.map((x) => (x.id === q.id ? value : x)),
                  })
                }
                onMove={(delta) => reorderQuestion(index, delta)}
                onDuplicate={() =>
                  changeSection({
                    questions: [
                      ...selected.questions.slice(0, index + 1),
                      { ...structuredClone(q), id: uid() },
                      ...selected.questions.slice(index + 1),
                    ],
                  })
                }
                onRemove={() =>
                  changeSection({ questions: selected.questions.filter((x) => x.id !== q.id) })
                }
              />
            ))}
            {!locked && (
              <Button
                className="h-12 w-full border-dashed"
                variant="outline"
                onClick={() => changeSection({ questions: [...selected.questions, newQuestion()] })}
              >
                <Plus />
                Agregar pregunta
              </Button>
            )}
          </div>
        </div>
      )}
      {tab === 'settings' && (
        <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1fr_300px]">
          <fieldset disabled={locked} className="min-w-0 space-y-6">
            <Card className="space-y-5 p-6">
              <h2 className="text-base font-semibold">Información institucional</h2>
              <Field label="Título de la encuesta">
                <Input
                  value={survey.title}
                  maxLength={240}
                  onChange={(e) => patch({ title: e.target.value })}
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Código aprobado *">
                  <Input
                    placeholder="F-A02.01-RH-025"
                    value={survey.code}
                    maxLength={100}
                    onChange={(e) => patch({ code: e.target.value })}
                  />
                </Field>
                <Field label="Versión *">
                  <Input
                    placeholder="02"
                    value={survey.version}
                    maxLength={30}
                    onChange={(e) => patch({ version: e.target.value })}
                  />
                </Field>
                <Field label="Fecha de aprobación *">
                  <Input
                    type="date"
                    value={survey.approval_date}
                    onChange={(e) => patch({ approval_date: e.target.value })}
                  />
                </Field>
              </div>
              <Field label="Presentación e instrucciones">
                <Textarea
                  rows={5}
                  value={survey.definition.description}
                  maxLength={10000}
                  onChange={(e) => definition({ description: e.target.value })}
                />
              </Field>
              <Field label="Mensaje de agradecimiento">
                <Textarea
                  value={survey.definition.thankYou}
                  maxLength={1000}
                  onChange={(e) => definition({ thankYou: e.target.value })}
                />
              </Field>
            </Card>
            <Card className="space-y-5 p-6">
              <h2 className="flex items-center gap-2 text-base font-semibold">
                <ShieldCheck className="size-4 text-primary" />
                Identificación de participantes
              </h2>
              <Field label="Tipo de encuesta">
                <Select
                  value={survey.definition.anonymous ? 'anonymous' : 'identified'}
                  onChange={(e) => definition({ anonymous: e.target.value === 'anonymous' })}
                >
                  <option value="anonymous">Anónima — sin identidad vinculada</option>
                  <option value="identified">Identificada — solicita datos del participante</option>
                </Select>
              </Field>
              {!survey.definition.anonymous && (
                <div className="space-y-3">
                  <p className="text-xs text-muted-foreground">
                    Datos que se solicitarán obligatoriamente:
                  </p>
                  {(['name', 'email', 'document'] as const).map((f) => (
                    <label key={f} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="size-4"
                        checked={survey.definition.identityFields.includes(f)}
                        onChange={(e) => {
                          const fields = e.target.checked
                            ? [...survey.definition.identityFields, f]
                            : survey.definition.identityFields.filter((x) => x !== f);
                          if (fields.length) definition({ identityFields: fields });
                        }}
                      />
                      {
                        {
                          name: 'Nombre completo',
                          email: 'Correo electrónico',
                          document: 'Documento de identidad',
                        }[f]
                      }
                    </label>
                  ))}
                </div>
              )}
              <p className="text-xs leading-6 text-muted-foreground">
                La configuración quedará fija al publicar. En las encuestas anónimas, evita pedir
                datos personales en las preguntas.
              </p>
            </Card>
            <Card className="space-y-5 p-6">
              <h2 className="flex items-center gap-2 text-base font-semibold">
                <Users className="size-4 text-primary" />
                Control de envíos
              </h2>
              <Field label="Acceso al formulario">
                <Select
                  value={survey.definition.accessMode}
                  onChange={(e) =>
                    definition({ accessMode: e.target.value as Definition['accessMode'] })
                  }
                >
                  <option value="OPEN">Enlace abierto con control básico por navegador</option>
                  <option value="INVITE">Invitaciones con enlaces de un solo uso</option>
                </Select>
              </Field>
              <p className="text-xs leading-6 text-muted-foreground">
                {survey.definition.accessMode === 'OPEN'
                  ? 'Cualquier persona con el enlace podrá responder. El control por navegador reduce repeticiones, pero no garantiza una única respuesta por persona.'
                  : 'Después de publicar podrás generar enlaces individuales. Cada enlace admitirá un envío; el responsable los compartirá manualmente.'}
              </p>
            </Card>
          </fieldset>
          <aside className="space-y-4">
            <Card className="p-5">
              <h3 className="text-sm font-semibold">Antes de publicar</h3>
              <ul className="mt-4 space-y-3 text-xs leading-5 text-muted-foreground">
                {[
                  'Registra código, versión y fecha aprobados.',
                  'Revisa las preguntas y su obligatoriedad.',
                  'Confirma identificación y tipo de acceso.',
                  'Prueba el formulario en la vista previa.',
                ].map((t) => (
                  <li className="flex gap-2" key={t}>
                    <Check className="mt-0.5 size-3.5 shrink-0 text-primary" />
                    {t}
                  </li>
                ))}
              </ul>
            </Card>
            <Card className="space-y-3 p-5">
              <h3 className="text-sm font-semibold">Conservar y reutilizar</h3>
              <p className="text-xs leading-5 text-muted-foreground">
                Duplicar crea un borrador con un enlace nuevo y sin respuestas.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                disabled={busy}
                onClick={duplicate}
              >
                <Copy />
                Duplicar encuesta
              </Button>
              {survey.status !== 'ARCHIVED' && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full text-red-700"
                  disabled={busy}
                  onClick={() => status('ARCHIVED')}
                >
                  <Archive />
                  Archivar encuesta
                </Button>
              )}
            </Card>
          </aside>
        </div>
      )}
      {tab === 'share' && (
        <div className="mt-6 max-w-3xl space-y-5">
          {!survey.published_at ? (
            <Card className="p-8 text-center">
              <Link2 className="mx-auto mb-4 size-8 text-primary/40" />
              <h2 className="text-lg font-semibold">Tu enlace estará listo al publicar</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Guarda el borrador, completa sus datos institucionales y revisa la vista previa.
              </p>
              <Button className="mt-5" onClick={() => setTab('settings')}>
                Revisar configuración
              </Button>
            </Card>
          ) : survey.definition.accessMode === 'OPEN' ? (
            <Card className="space-y-5 p-6">
              <h2 className="text-lg font-semibold">Comparte tu encuesta</h2>
              <p className="text-sm leading-6 text-muted-foreground">
                Copia este enlace y compártelo con los participantes de la misma red.
              </p>
              <div className="flex gap-2">
                <Input
                  aria-label="Enlace público"
                  value={publicLink}
                  readOnly
                  onFocus={(e) => e.target.select()}
                />
                <Button onClick={() => copy(publicLink)}>
                  <Copy />
                  <span className="hidden sm:inline">Copiar</span>
                </Button>
              </div>
              <Button asChild variant="outline">
                <a href={publicLink} target="_blank" rel="noreferrer">
                  <ExternalLink />
                  Abrir formulario
                </a>
              </Button>
              {survey.status !== 'OPEN' && (
                <p className="text-xs text-amber-800">
                  Esta encuesta no está recibiendo respuestas.
                </p>
              )}
            </Card>
          ) : (
            <Card className="space-y-5 p-6">
              <h2 className="text-lg font-semibold">Invitaciones de un solo uso</h2>
              <p className="text-sm leading-6 text-muted-foreground">
                Genera los enlaces y compártelos manualmente. Las invitaciones no se vinculan con
                las respuestas en las encuestas anónimas.
              </p>
              {counts && (
                <div className="flex gap-5 rounded-lg bg-muted p-4 text-sm">
                  <span>
                    <strong>{counts.total}</strong> generadas
                  </span>
                  <span>
                    <strong>{counts.used}</strong> utilizadas
                  </span>
                </div>
              )}
              <div className="flex items-end gap-3">
                <Field label="Cantidad de enlaces">
                  <Input
                    type="number"
                    min={1}
                    max={500}
                    className="w-32"
                    value={count}
                    onChange={(e) => setCount(Number(e.target.value))}
                  />
                </Field>
                <Button
                  disabled={busy || survey.status === 'ARCHIVED' || count < 1 || count > 500}
                  onClick={generate}
                >
                  {busy ? <Loader2 className="animate-spin" /> : <Plus />}Generar enlaces
                </Button>
              </div>
              {links.length > 0 && (
                <div className="space-y-3 border-t pt-5">
                  <p className="text-xs leading-5 text-amber-800">
                    Guarda estos enlaces ahora. Por seguridad, sus valores completos no se podrán
                    consultar al salir de esta página.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" onClick={() => copy(links.join('\n'))}>
                      <Copy />
                      Copiar todos
                    </Button>
                    <Button variant="outline" onClick={downloadLinks}>
                      <Download />
                      Descargar TXT
                    </Button>
                  </div>
                  <Textarea
                    aria-label="Invitaciones generadas"
                    readOnly
                    rows={8}
                    value={links.join('\n')}
                    className="text-xs"
                    onFocus={(e) => e.target.select()}
                  />
                </div>
              )}
            </Card>
          )}
          <div className="rounded-lg border bg-muted/60 p-4 text-xs leading-6 text-muted-foreground">
            Para compartir con otros equipos, abre este panel usando la dirección de red de tu
            computadora. Un enlace con “localhost” funciona solamente en este equipo.
          </div>
        </div>
      )}
    </>
  );
}
