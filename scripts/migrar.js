import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { pool } from '../src/config/database.js';

try {
  if (!process.env.DATABASE_URL) throw new Error('Preencha DATABASE_URL no arquivo .env.');
  const sql = await readFile(new URL('../database/schema.sql', import.meta.url), 'utf8');
  await pool.query(sql);
  console.log('Migração concluída: tabelas do protótipo estão prontas.');
} catch (erro) {
  console.error(`Não foi possível executar a migração: ${erro.message}`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
