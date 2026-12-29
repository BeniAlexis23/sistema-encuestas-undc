import mysql, { type RowDataPacket, type PoolConnection } from 'mysql2/promise';
import { config } from './config.js';
export const pool = mysql.createPool({
  ...config.db,
  connectionLimit: 10,
  charset: 'utf8mb4',
  timezone: 'Z',
  dateStrings: true,
});
export async function rows<T = RowDataPacket>(
  sql: string,
  params: (string | number | boolean | null)[] = [],
): Promise<T[]> {
  const [data] = await pool.execute(sql, params);
  return data as T[];
}
export async function transaction<T>(fn: (connection: PoolConnection) => Promise<T>): Promise<T> {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await fn(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
export function json<T>(value: T | string): T {
  return typeof value === 'string' ? JSON.parse(value) : value;
}
