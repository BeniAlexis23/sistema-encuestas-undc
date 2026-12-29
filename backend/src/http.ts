import type { Request, Response, NextFunction } from 'express';
import { createHash } from 'node:crypto';
import { rows } from './db.js';
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}
export type User = {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'RESPONSIBLE';
  office_id: string | null;
  office_name?: string;
  active: boolean;
};
declare global {
  namespace Express {
    interface Request {
      user?: User;
    }
  }
}
export const hash = (value: string) => createHash('sha256').update(value).digest('hex');
export async function authenticated(req: Request, _res: Response, next: NextFunction) {
  const token = req.cookies?.undc_session;
  if (typeof token !== 'string') throw new HttpError(401, 'Inicia sesión para continuar.');
  const [user] = await rows<User>(
    'SELECT u.id,u.name,u.email,u.role,u.office_id,u.active,o.name office_name FROM sessions s JOIN users u ON u.id=s.user_id LEFT JOIN offices o ON o.id=u.office_id WHERE s.token_hash=? AND s.expires_at>UTC_TIMESTAMP() AND u.active=1',
    [hash(token)],
  );
  if (!user) throw new HttpError(401, 'La sesión expiró. Vuelve a ingresar.');
  req.user = user;
  next();
}
export function admin(req: Request, _res: Response, next: NextFunction) {
  if (req.user?.role !== 'ADMIN')
    throw new HttpError(403, 'Esta acción requiere un administrador general.');
  next();
}
export function canManage(user: User, survey: { created_by: string }) {
  return user.role === 'ADMIN' || survey.created_by === user.id;
}
