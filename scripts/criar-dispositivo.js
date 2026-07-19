import 'dotenv/config';
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { pool } from '../src/config/database.js';
import { criarHashDeBusca, criarHashSecreto } from '../src/utils/hash.js';

const terminal = createInterface({ input, output });

try {
  if (!process.env.DATABASE_URL) throw new Error('Preencha DATABASE_URL no arquivo .env e execute a migração primeiro.');
  const nome = (await terminal.question('Nome do botão/residência: ')).trim();
  const deviceId = (await terminal.question('Device ID: ')).trim();
  const codigoAcesso = (await terminal.question('Código visível de acesso: ')).trim().toUpperCase();
  const deviceSecret = (await terminal.question('Chave secreta interna do ESP32: ')).trim();

  if (!nome || !deviceId || !codigoAcesso || deviceSecret.length < 12) {
    throw new Error('Preencha todos os campos e use uma chave interna com pelo menos 12 caracteres.');
  }

  const codigoHash = await criarHashSecreto(codigoAcesso);
  const secretHash = await criarHashSecreto(deviceSecret);
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    const { rows } = await cliente.query(
      `INSERT INTO dispositivos
        (device_id, codigo_acesso_busca, codigo_acesso_hash, device_secret_hash, nome)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [deviceId, criarHashDeBusca(codigoAcesso), codigoHash, secretHash, nome],
    );
    await cliente.query('INSERT INTO configuracoes (dispositivo_id) VALUES ($1)', [rows[0].id]);
    await cliente.query('COMMIT');
  } catch (erro) {
    await cliente.query('ROLLBACK');
    throw erro;
  } finally {
    cliente.release();
  }

  console.log('Dispositivo criado com sucesso.');
  console.log(`Código visível: ${codigoAcesso}`);
  console.log('A chave interna foi armazenada somente como hash e não será exibida.');
} catch (erro) {
  console.error(`Não foi possível criar o dispositivo: ${erro.code === '23505' ? 'deviceId ou código já cadastrado.' : erro.message}`);
  process.exitCode = 1;
} finally {
  terminal.close();
  await pool.end();
}
