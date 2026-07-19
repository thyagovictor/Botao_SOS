import pg from 'pg';
import { env } from './env.js';

const { Pool } = pg;
const bancoRemotoComSsl = env.nodeEnv === 'production' || env.databaseUrl?.includes('supabase.co');

export const pool = new Pool({
  connectionString: env.databaseUrl,
  ssl: bancoRemotoComSsl ? { rejectUnauthorized: false } : false,
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

export async function verificarBanco() {
  await pool.query('SELECT 1');
}
