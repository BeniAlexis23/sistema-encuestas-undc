'use client';
import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Check, LockKeyhole, Loader2, ClipboardList, ShieldCheck } from 'lucide-react';
import { api, jsonBody } from '@/lib/api';
import { Brand } from '@/components/brand';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field, ErrorBox } from '@/components/common';
export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/auth/login', { method: 'POST', body: jsonBody({ email, password }) });
      router.replace('/admin');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden bg-[#173f2a] p-12 text-white lg:flex lg:flex-col xl:p-16">
        <div className="absolute -bottom-64 -right-48 size-[650px] rounded-full border border-white/10" />
        <div className="absolute -bottom-48 -right-32 size-[500px] rounded-full border border-white/10" />
        <Brand light />
        <div className="relative my-auto max-w-lg py-16">
          <span className="mb-8 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-3 py-1.5 text-xs text-white/80">
            <span className="size-1.5 rounded-full bg-[#e7cb58]" />
            Una universidad que escucha
          </span>
          <h1 className="text-5xl leading-[1.15] font-semibold tracking-tight">
            Cada respuesta
            <br />
            nos ayuda a<br />
            <span className="text-[#e7cb58]">seguir mejorando.</span>
          </h1>
          <p className="mt-6 max-w-sm text-base leading-7 text-white/65">
            Un espacio para conocer experiencias, recoger ideas y construir juntos una mejor
            universidad.
          </p>
          <div className="mt-10 space-y-4 text-sm text-white/85">
            {[
              'Encuestas con identidad institucional',
              'Resultados claros para tomar decisiones',
              'Gestión organizada por oficinas',
            ].map((t) => (
              <p key={t} className="flex items-center gap-3">
                <Check className="size-4 text-[#e7cb58]" />
                {t}
              </p>
            ))}
          </div>
        </div>
        <p className="relative text-xs text-white/45">
          Universidad Nacional de Cañete · Oficina de Tecnologías de la Información
        </p>
      </section>
      <section className="flex flex-col justify-center bg-white px-6 py-12 sm:px-12">
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-12 lg:hidden">
            <Brand />
          </div>
          <div className="mb-6 flex size-12 items-center justify-center rounded-xl bg-secondary">
            <LockKeyhole className="size-5 text-primary" />
          </div>
          <p className="mb-3 text-xs font-bold tracking-[.18em] text-primary">
            PANEL DE ADMINISTRACIÓN
          </p>
          <h2 className="text-3xl font-semibold tracking-tight">Bienvenido de nuevo</h2>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Ingresa a tu cuenta para gestionar las encuestas de tu oficina.
          </p>
          <form onSubmit={submit} className="mt-8 space-y-5">
            {error && <ErrorBox message={error} />}
            <Field label="Correo electrónico">
              <Input
                autoComplete="username"
                type="email"
                required
                placeholder="tu.nombre@undc.edu.pe"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
            <Field label="Contraseña">
              <Input
                autoComplete="current-password"
                type="password"
                required
                placeholder="Ingresa tu contraseña"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
            <Button type="submit" className="mt-2 w-full" size="lg" disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : null}Ingresar al panel
              <ArrowRight />
            </Button>
          </form>
          <p className="mt-6 flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="size-4" />
            Acceso exclusivo para personal autorizado
          </p>
          <div className="mt-12 border-t pt-6">
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <ClipboardList className="size-4" />
              ¿Vas a responder una encuesta?
            </p>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              Utiliza el enlace que te compartió la oficina responsable. No necesitas una cuenta
              administrativa.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
