import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });
const production = process.env.NODE_ENV === 'production';
if (production) {
  const origin = process.env.APP_ORIGIN;
  if (!origin || !origin.startsWith('https://') || new URL(origin).origin !== origin)
    throw new Error('APP_ORIGIN debe ser un origen HTTPS sin ruta ni barra final.');
  if (!process.env.DB_HOST || !process.env.DB_PASSWORD || !process.env.DB_CA_FILE)
    throw new Error('Falta configurar la conexión MySQL de producción.');
}
export const config = {
  production,
  port: Number(process.env.PORT || 4000),
  host: process.env.HOST || '127.0.0.1',
  origin: process.env.APP_ORIGIN || 'http://localhost:3000',
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3307),
    database: process.env.DB_NAME || 'encuestas_undc',
    user: process.env.DB_USER || 'encuestas_app',
    password: process.env.DB_PASSWORD || '',
    ...(process.env.DB_CA_FILE
      ? { ssl: { ca: readFileSync(process.env.DB_CA_FILE, 'utf8'), rejectUnauthorized: true } }
      : {}),
    ...(process.env.DB_SERVER_PUBLIC_KEY
      ? {
          serverPublicKey: readFileSync(
            resolve(
              fileURLToPath(new URL('../', import.meta.url)),
              process.env.DB_SERVER_PUBLIC_KEY,
            ),
            'utf8',
          ),
        }
      : {}),
  },
  secureCookie: production || process.env.COOKIE_SECURE === 'true',
};
