'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Plus,
  ArrowUpRight,
  ClipboardList,
  MessageSquare,
  Radio,
  FileEdit,
  Search,
  FileText,
  ArrowRight,
  Copy,
  Loader2,
} from 'lucide-react';
import { useUser } from '@/components/admin-shell';
import { useToast, Field, Modal, Loading, ErrorBox } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { StatusBadge } from '@/components/ui/badge';
import { api, jsonBody } from '@/lib/api';
import type { Survey, Office } from '@/lib/types';
import { dateLabel } from '@/lib/utils';
export default function Dashboard() {
  const user = useUser();
  const router = useRouter();
  const toast = useToast();
  const [surveys, setSurveys] = useState<Survey[]>([]);
  const [offices, setOffices] = useState<Office[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('ALL');
  const [modal, setModal] = useState(false);
  const [template, setTemplate] = useState<'blank' | 'climate'>('blank');
  const [office, setOffice] = useState('');
  const [busy, setBusy] = useState(false);
  const [createError, setCreateError] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [s, o] = await Promise.all([
        api<{ surveys: Survey[] }>('/surveys'),
        api<{ offices: Office[] }>('/offices'),
      ]);
      setSurveys(s.surveys);
      setOffices(o.offices);
      setOffice((v) => v || o.offices[0]?.id || '');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  function open(t: 'blank' | 'climate') {
    setTemplate(t);
    setCreateError('');
    setModal(true);
  }
  async function create() {
    setBusy(true);
    setCreateError('');
    try {
      const d = await api<{ survey: Survey }>('/surveys', {
        method: 'POST',
        body: jsonBody({ template, officeId: office || undefined }),
      });
      router.push(`/admin/surveys/${d.survey.id}`);
    } catch (e) {
      setCreateError((e as Error).message);
      setBusy(false);
    }
  }
  async function duplicate(s: Survey) {
    setBusy(true);
    try {
      const d = await api<{ survey: Survey }>(`/surveys/${s.id}/duplicate`, { method: 'POST' });
      toast('Copia creada sin respuestas.');
      router.push(`/admin/surveys/${d.survey.id}`);
    } catch (e) {
      toast((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  }
  const filtered = surveys.filter(
    (s) =>
      (status === 'ALL' || s.status === status) &&
      `${s.title} ${s.code} ${s.office_name}`.toLowerCase().includes(query.toLowerCase()),
  );
  const stats = [
    {
      label: 'Encuestas en total',
      value: surveys.length,
      icon: ClipboardList,
      color: 'bg-[#edf1f8] text-[#526e9e]',
      note: 'Tu espacio de encuestas',
    },
    {
      label: 'Publicadas',
      value: surveys.filter((s) => s.status === 'OPEN').length,
      icon: Radio,
      color: 'bg-[#edf5ed] text-primary',
      note: 'Recibiendo respuestas',
    },
    {
      label: 'Respuestas recibidas',
      value: surveys.reduce((a, s) => a + Number(s.response_count || 0), 0),
      icon: MessageSquare,
      color: 'bg-[#faf5e5] text-[#a18630]',
      note: 'La voz de nuestra comunidad',
    },
    {
      label: 'En preparación',
      value: surveys.filter((s) => s.status === 'DRAFT').length,
      icon: FileEdit,
      color: 'bg-[#f3eef8] text-[#8863a6]',
      note: 'Borradores por publicar',
    },
  ];
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="mb-2 text-xs text-muted-foreground">GESTIÓN INSTITUCIONAL</p>
          <h1 className="text-3xl font-semibold tracking-tight">Tus encuestas</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Crea, comparte y convierte las respuestas en mejoras.
          </p>
        </div>
        <Button onClick={() => open('blank')}>
          <Plus />
          Nueva encuesta
        </Button>
      </div>
      {error && (
        <div className="mt-5">
          <ErrorBox message={error} retry={load} />
        </div>
      )}
      <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label} className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-muted-foreground">{s.label}</p>
              <div className={`rounded-lg p-2 ${s.color}`}>
                <s.icon className="size-4" />
              </div>
            </div>
            <p className="mt-3 text-3xl font-semibold tracking-tight">{loading ? '—' : s.value}</p>
            <p className="mt-2 text-[11px] text-muted-foreground">{s.note}</p>
          </Card>
        ))}
      </div>
      <div className="relative mt-7 flex flex-wrap items-center justify-between gap-5 overflow-hidden rounded-xl border border-[#dce6d6] bg-[#edf3e8] px-6 py-6">
        <div className="flex items-center gap-4">
          <div className="hidden rounded-xl border border-white bg-white/70 p-3 sm:block">
            <FileText className="size-7 text-primary" />
          </div>
          <div>
            <p className="mb-1 text-[10px] font-bold tracking-[.13em] text-primary">
              PLANTILLA INSTITUCIONAL
            </p>
            <h2 className="text-base font-semibold">
              Escuchar también es construir un mejor clima laboral.
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Empieza con el formato F-A02.01-RH-025 y personaliza tu próxima aplicación.
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          className="border-[#c8d8c0] bg-white/70 text-primary"
          onClick={() => open('climate')}
        >
          Usar plantilla
          <ArrowRight />
        </Button>
      </div>
      <section className="mt-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold">Todas las encuestas</h2>
            <span className="rounded-md bg-white px-2 py-1 text-xs text-muted-foreground">
              {surveys.length}
            </span>
          </div>
          <div className="flex w-full gap-3 sm:w-auto">
            <div className="relative min-w-0 flex-1 sm:w-60">
              <Search className="absolute top-3 left-3 size-4 text-muted-foreground" />
              <Input
                aria-label="Buscar encuestas"
                className="pl-9"
                placeholder="Buscar por título o código…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <Select
              aria-label="Filtrar por estado"
              className="w-36 shrink-0"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="ALL">Todos los estados</option>
              <option value="DRAFT">Borradores</option>
              <option value="OPEN">Publicadas</option>
              <option value="CLOSED">Cerradas</option>
              <option value="ARCHIVED">Archivadas</option>
            </Select>
          </div>
        </div>
        <Card className="overflow-hidden">
          {loading ? (
            <Loading />
          ) : !filtered.length ? (
            <div className="grid justify-items-center gap-3 px-6 py-16 text-center">
              <ClipboardList className="size-9 text-primary/35" />
              <h3 className="font-semibold">
                {query || status !== 'ALL'
                  ? 'No encontramos encuestas'
                  : 'Tu próxima encuesta empieza aquí'}
              </h3>
              <p className="max-w-sm text-sm text-muted-foreground">
                {query || status !== 'ALL'
                  ? 'Prueba con otro título, código o estado.'
                  : 'Crea un formulario o utiliza la plantilla institucional para comenzar.'}
              </p>
              {!query && status === 'ALL' && (
                <Button onClick={() => open('blank')} className="mt-2">
                  <Plus />
                  Crear encuesta
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-[#fafbf9] text-[11px] font-medium text-muted-foreground">
                  <tr>
                    <th className="px-6 py-4">ENCUESTA</th>
                    <th className="px-4 py-4">ESTADO</th>
                    <th className="px-4 py-4">RESPUESTAS</th>
                    <th className="px-4 py-4">ACTUALIZACIÓN</th>
                    <th className="px-6 py-4 text-right">ACCIONES</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((s) => (
                    <tr key={s.id} className="border-b last:border-b-0 hover:bg-muted/30">
                      <td className="px-6 py-5">
                        <Link
                          href={`/admin/surveys/${s.id}`}
                          className="flex min-w-64 items-center gap-3"
                        >
                          <div className="rounded-lg border bg-white p-2.5">
                            <ClipboardList className="size-5 text-primary/75" />
                          </div>
                          <div>
                            <p className="max-w-sm font-semibold leading-5 hover:text-primary">
                              {s.title}
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {s.code || 'Código pendiente'} <span className="px-1">·</span>{' '}
                              {s.office_name}
                            </p>
                          </div>
                        </Link>
                      </td>
                      <td className="px-4 py-5">
                        <StatusBadge status={s.status} />
                      </td>
                      <td className="px-4 py-5">
                        <Link
                          className="inline-flex items-center gap-2 font-semibold hover:text-primary"
                          href={`/admin/surveys/${s.id}/results`}
                        >
                          {s.response_count || 0}
                          <ArrowUpRight className="size-3.5 text-muted-foreground" />
                        </Link>
                      </td>
                      <td className="whitespace-nowrap px-4 py-5 text-xs text-muted-foreground">
                        {dateLabel(s.updated_at)}
                      </td>
                      <td className="px-6 py-5">
                        <div className="flex justify-end gap-1">
                          <Button asChild variant="outline" size="sm">
                            <Link href={`/admin/surveys/${s.id}`}>
                              {s.status === 'DRAFT' ? 'Editar' : 'Ver encuesta'}
                            </Link>
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Duplicar encuesta"
                            aria-label={`Duplicar ${s.title}`}
                            disabled={busy}
                            onClick={() => duplicate(s)}
                          >
                            <Copy />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
        <p className="mt-4 text-xs text-muted-foreground">
          {filtered.length} {filtered.length === 1 ? 'encuesta' : 'encuestas'} ·{' '}
          {user.role === 'ADMIN' ? 'Todas las oficinas' : 'Solo tus encuestas'}
        </p>
      </section>
      <Modal open={modal} onClose={() => !busy && setModal(false)} title="Crear una encuesta">
        <div className="space-y-5">
          {createError && <ErrorBox message={createError} />}
          <div className="grid grid-cols-2 gap-3">
            {(
              [
                { value: 'blank', title: 'Desde cero', text: 'Tu formulario, a tu medida.' },
                { value: 'climate', title: 'Clima laboral', text: 'Formato institucional UNDC.' },
              ] as const
            ).map((t) => (
              <button
                key={t.value}
                onClick={() => setTemplate(t.value)}
                className={`rounded-xl border-2 p-4 text-left ${template === t.value ? 'border-primary bg-secondary/40' : 'border-border'}`}
              >
                <FileText className="mb-3 size-5 text-primary" />
                <p className="text-sm font-semibold">{t.title}</p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">{t.text}</p>
              </button>
            ))}
          </div>
          {user.role === 'ADMIN' && (
            <Field label="Oficina responsable">
              <Select required value={office} onChange={(e) => setOffice(e.target.value)}>
                <option value="">Selecciona una oficina</option>
                {offices.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </Select>
              {!offices.length && (
                <Link className="text-xs text-primary underline" href="/admin/team">
                  Primero crea una oficina
                </Link>
              )}
            </Field>
          )}
          <p className="text-xs leading-5 text-muted-foreground">
            Se creará un borrador. Podrás editarlo y revisar su vista previa antes de publicarlo.
          </p>
          <Button
            className="w-full"
            disabled={busy || (!office && user.role === 'ADMIN')}
            onClick={create}
          >
            {busy ? <Loader2 className="animate-spin" /> : <Plus />}Crear borrador
          </Button>
        </div>
      </Modal>
    </>
  );
}
