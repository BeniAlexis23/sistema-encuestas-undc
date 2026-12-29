'use client';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Building2, Plus, Users, UserPlus, Pencil, ShieldCheck } from 'lucide-react';
import { api, jsonBody } from '@/lib/api';
import type { Office, User } from '@/lib/types';
import { useUser } from '@/components/admin-shell';
import { Loading, ErrorBox, Modal, Field, useToast } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
export default function Team() {
  const current = useUser();
  const toast = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [offices, setOffices] = useState<Office[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modal, setModal] = useState<'office' | 'user' | null>(null);
  const [editingOffice, setEditingOffice] = useState<Office | null>(null);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<User['role']>('RESPONSIBLE');
  const [office, setOffice] = useState('');
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const load = useCallback(async () => {
    try {
      const [u, o] = await Promise.all([
        api<{ users: User[] }>('/users'),
        api<{ offices: Office[] }>('/offices'),
      ]);
      setUsers(u.users);
      setOffices(o.offices);
      setOffice((v) => v || o.offices[0]?.id || '');
      setError('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    if (current.role === 'ADMIN') void load();
  }, [load, current.role]);
  function openOffice(o: Office | null) {
    setEditingOffice(o);
    setName(o?.name || '');
    setFormError('');
    setModal('office');
  }
  function openUser(u: User | null) {
    setEditingUser(u);
    setName(u?.name || '');
    setEmail(u?.email || '');
    setPassword('');
    setRole(u?.role || 'RESPONSIBLE');
    setOffice(u?.office_id || offices[0]?.id || '');
    setActive(u ? Boolean(u.active) : true);
    setFormError('');
    setModal('user');
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFormError('');
    try {
      if (modal === 'office')
        await api(editingOffice ? `/offices/${editingOffice.id}` : '/offices', {
          method: editingOffice ? 'PATCH' : 'POST',
          body: jsonBody({ name }),
        });
      else if (editingUser)
        await api(`/users/${editingUser.id}`, {
          method: 'PATCH',
          body: jsonBody({ name, active, ...(password ? { password } : {}) }),
        });
      else
        await api('/users', {
          method: 'POST',
          body: jsonBody({ name, email, password, role, officeId: office || null }),
        });
      setModal(null);
      toast('Datos guardados.');
      await load();
    } catch (e) {
      setFormError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (current.role !== 'ADMIN')
    return <ErrorBox message="Esta sección está disponible para el administrador general." />;
  if (loading) return <Loading />;
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="mb-2 text-xs text-muted-foreground">ADMINISTRACIÓN GENERAL</p>
          <h1 className="text-3xl font-semibold tracking-tight">Oficinas y usuarios</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Organiza el acceso de los responsables de encuestas.
          </p>
        </div>
        <Button onClick={() => openUser(null)}>
          <UserPlus />
          Nuevo usuario
        </Button>
      </div>
      {error && (
        <div className="mt-5">
          <ErrorBox message={error} retry={load} />
        </div>
      )}
      <div className="mt-8 grid items-start gap-6 xl:grid-cols-[300px_1fr]">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <Building2 className="size-4 text-primary" />
              Oficinas
            </h2>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Crear oficina"
              onClick={() => openOffice(null)}
            >
              <Plus />
            </Button>
          </div>
          <div className="divide-y">
            {offices.map((o) => (
              <div key={o.id} className="flex items-center justify-between gap-3 px-5 py-4">
                <div>
                  <p className="text-sm leading-5 font-medium">{o.name}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {users.filter((u) => u.office_id === o.id).length} usuarios asignados
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Editar ${o.name}`}
                  onClick={() => openOffice(o)}
                >
                  <Pencil />
                </Button>
              </div>
            ))}
          </div>
          <div className="border-t p-4">
            <Button className="w-full" variant="outline" onClick={() => openOffice(null)}>
              <Plus />
              Agregar oficina
            </Button>
          </div>
        </Card>
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <Users className="size-4 text-primary" />
              Usuarios del sistema
            </h2>
            <Badge>{users.length}</Badge>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/30 text-[11px] text-muted-foreground">
                <tr>
                  <th className="px-5 py-4">USUARIO</th>
                  <th className="px-4 py-4">ROL / OFICINA</th>
                  <th className="px-4 py-4">ESTADO</th>
                  <th className="px-4 py-4">
                    <span className="sr-only">Editar</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b last:border-b-0">
                    <td className="px-5 py-5">
                      <p className="font-medium">{u.name}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{u.email}</p>
                    </td>
                    <td className="px-4 py-5">
                      <p className="text-xs font-medium">
                        {u.role === 'ADMIN' ? 'Administrador general' : 'Responsable'}
                      </p>
                      <p className="mt-1 max-w-48 text-xs leading-5 text-muted-foreground">
                        {u.office_name || 'Todas las oficinas'}
                      </p>
                    </td>
                    <td className="px-4 py-5">
                      <Badge
                        className={
                          u.active ? 'bg-secondary text-primary' : 'bg-red-50 text-red-700'
                        }
                      >
                        {u.active ? 'Activo' : 'Inactivo'}
                      </Badge>
                    </td>
                    <td className="px-4 py-5">
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Editar usuario ${u.name}`}
                        onClick={() => openUser(u)}
                      >
                        <Pencil />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
      <div className="mt-6 flex items-start gap-2 rounded-lg border bg-secondary/40 p-4 text-xs leading-6 text-primary">
        <ShieldCheck className="mt-1 size-4 shrink-0" />
        Los responsables solo administran sus propias encuestas y resultados. El administrador
        general puede gestionar todo el sistema.
      </div>
      <Modal
        title={
          modal === 'office'
            ? editingOffice
              ? 'Editar oficina'
              : 'Nueva oficina'
            : editingUser
              ? 'Editar usuario'
              : 'Nuevo usuario'
        }
        open={modal !== null}
        onClose={() => !busy && setModal(null)}
      >
        <form onSubmit={submit} className="space-y-5">
          {formError && <ErrorBox message={formError} />}
          <Field label={modal === 'office' ? 'Nombre de la oficina' : 'Nombre completo'}>
            <Input
              required
              minLength={modal === 'office' ? 3 : 2}
              maxLength={modal === 'office' ? 180 : 160}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          {modal === 'user' && (
            <>
              <Field label="Correo electrónico">
                <Input
                  required
                  type="email"
                  maxLength={190}
                  value={email}
                  disabled={!!editingUser}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>
              <Field
                label={editingUser ? 'Nueva contraseña (opcional)' : 'Contraseña'}
                hint="Usa al menos 12 caracteres. Comparte las credenciales por un medio seguro."
              >
                <Input
                  type="password"
                  autoComplete="new-password"
                  required={!editingUser}
                  minLength={12}
                  maxLength={100}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </Field>
              {!editingUser ? (
                <>
                  <Field label="Rol">
                    <Select value={role} onChange={(e) => setRole(e.target.value as User['role'])}>
                      <option value="RESPONSIBLE">Responsable de oficina</option>
                      <option value="ADMIN">Administrador general</option>
                    </Select>
                  </Field>
                  <Field label="Oficina">
                    <Select
                      required={role === 'RESPONSIBLE'}
                      value={office}
                      onChange={(e) => setOffice(e.target.value)}
                    >
                      <option value="">Sin oficina</option>
                      {offices.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </>
              ) : (
                <label className="flex items-center gap-2 text-sm">
                  <input
                    className="size-4"
                    type="checkbox"
                    checked={active}
                    disabled={editingUser.id === current.id}
                    onChange={(e) => setActive(e.target.checked)}
                  />
                  Cuenta activa
                </label>
              )}
            </>
          )}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? 'Guardando…' : 'Guardar'}
          </Button>
        </form>
      </Modal>
    </>
  );
}
