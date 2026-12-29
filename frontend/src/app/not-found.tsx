import Link from 'next/link';
import { Brand } from '@/components/brand';
export default function NotFound() {
  return (
    <main className="mx-auto grid min-h-screen max-w-xl content-center gap-6 px-6">
      <Brand />
      <p className="text-sm font-semibold text-primary">ERROR 404</p>
      <h1 className="text-3xl font-bold">Esta página no está disponible</h1>
      <p className="text-muted-foreground">
        Revisa el enlace que recibiste o vuelve al panel de encuestas.
      </p>
      <Link href="/admin" className="font-semibold text-primary underline">
        Ir al panel
      </Link>
    </main>
  );
}
