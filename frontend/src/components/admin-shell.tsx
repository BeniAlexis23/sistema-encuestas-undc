'use client';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Building2,
  LogOut,
  Menu,
  X,
  ChevronRight,
  ShieldCheck,
  PanelLeftClose,
} from 'lucide-react';
import type { User } from '@/lib/types';
import { api } from '@/lib/api';
import { Brand } from './brand';
import { Button } from './ui/button';
import { Loading, ErrorBox } from './common';
const AuthContext = createContext<User | null>(null);
export function useUser() {
  const u = useContext(AuthContext);
  if (!u) throw new Error('Sesión no disponible.');
  return u;
}
export function AdminShell({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState('');
  const [menu, setMenu] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const path = usePathname();
  const router = useRouter();
  useEffect(() => {
    api<{ user: User }>('/auth/me')
      .then((d) => setUser(d.user))
      .catch((e) => setError(e.message));
  }, []);
  useEffect(() => setMenu(false), [path]);
  async function logout() {
    setLeaving(true);
    try {
      await api('/auth/logout', { method: 'POST' });
      router.replace('/login');
    } catch (e) {
      setError((e as Error).message);
      setLeaving(false);
    }
  }
  if (error && !user)
    return (
      <div className="mx-auto max-w-lg p-8">
        <ErrorBox message={error} retry={() => window.location.reload()} />
      </div>
    );
  if (!user) return <Loading label="Verificando tu sesión…" />;
  return (
    <AuthContext.Provider value={user}>
      <div className="min-h-screen">
        {menu && (
          <button
            aria-label="Cerrar menú"
            onClick={() => setMenu(false)}
            className="fixed inset-0 z-30 bg-black/30 lg:hidden"
          />
        )}
        <aside
          className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r bg-white transition-transform lg:translate-x-0 ${menu ? 'translate-x-0' : '-translate-x-full'}`}
        >
          <div className="flex h-24 items-center justify-between px-6">
            <Brand />
            <button className="lg:hidden" onClick={() => setMenu(false)} aria-label="Cerrar menú">
              <X className="size-5" />
            </button>
          </div>
          <div className="px-5 pt-6">
            <p className="px-3 text-[10px] font-bold tracking-[.15em] text-muted-foreground">
              ESPACIO DE TRABAJO
            </p>
            <nav className="mt-3 space-y-1">
              <Link
                href="/admin"
                className={`flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-semibold ${path === '/admin' || path.includes('/surveys') ? 'bg-secondary text-primary' : 'text-muted-foreground hover:bg-muted'}`}
              >
                <LayoutDashboard className="size-4" />
                Encuestas
              </Link>
              {user.role === 'ADMIN' && (
                <Link
                  href="/admin/team"
                  className={`flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-semibold ${path === '/admin/team' ? 'bg-secondary text-primary' : 'text-muted-foreground hover:bg-muted'}`}
                >
                  <Building2 className="size-4" />
                  Oficinas y usuarios
                </Link>
              )}
            </nav>
          </div>
          <div className="mx-5 mt-auto mb-6 rounded-xl bg-[#f6f7ef] p-4">
            <ShieldCheck className="mb-3 size-5 text-primary" />
            <p className="text-xs font-semibold">Tu rol en el sistema</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              {user.role === 'ADMIN'
                ? 'Administrador general. Puedes gestionar todas las oficinas y encuestas.'
                : `Responsable · ${user.office_name || 'Oficina asignada'}`}
            </p>
          </div>
          <div className="border-t p-5">
            <div className="flex items-center gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-white">
                {user.name
                  .split(' ')
                  .slice(0, 2)
                  .map((n) => n[0])
                  .join('')}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold">{user.name}</p>
                <p className="mt-1 truncate text-[11px] text-muted-foreground">{user.email}</p>
              </div>
            </div>
            <Button
              className="mt-3 w-full justify-start"
              variant="ghost"
              size="sm"
              onClick={logout}
              disabled={leaving}
            >
              <LogOut />
              Cerrar sesión
            </Button>
          </div>
        </aside>
        <div className="lg:pl-64">
          <header className="flex h-20 items-center justify-between gap-3 border-b bg-white/90 px-5 sm:px-8">
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <Button
                className="lg:hidden"
                size="icon"
                variant="ghost"
                aria-label="Abrir menú"
                onClick={() => setMenu(true)}
              >
                <Menu />
              </Button>
              <PanelLeftClose className="hidden size-4 lg:block" />
              <span className="hidden sm:inline">Espacio institucional</span>
              <ChevronRight className="hidden size-3 sm:block" />
              <span className="font-medium text-foreground">
                {path.includes('/team') ? 'Oficinas y usuarios' : 'Encuestas'}
              </span>
            </div>
            <span className="rounded-full border bg-muted/50 px-3 py-1.5 text-[11px] font-medium text-muted-foreground">
              Versión de prueba local
            </span>
          </header>
          <main className="mx-auto max-w-[1500px] px-5 py-7 sm:px-8 sm:py-9">
            {error && (
              <div className="mb-4">
                <ErrorBox message={error} />
              </div>
            )}
            {children}
          </main>
          <footer className="px-8 py-6 text-center text-[11px] text-muted-foreground">
            UNDC · Universidad Nacional de Cañete
          </footer>
        </div>
      </div>
    </AuthContext.Provider>
  );
}
