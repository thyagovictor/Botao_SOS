import { pool } from '../config/database.js';

export async function buscarDispositivoPorCodigo(codigoBusca) {
  const { rows } = await pool.query(
    'SELECT * FROM dispositivos WHERE codigo_acesso_busca = $1',
    [codigoBusca],
  );
  return rows[0] ?? null;
}

export async function buscarDispositivoPorDeviceId(deviceId) {
  const { rows } = await pool.query('SELECT * FROM dispositivos WHERE device_id = $1', [deviceId]);
  return rows[0] ?? null;
}

export async function buscarDispositivoPorId(id) {
  const { rows } = await pool.query(
    `SELECT d.id, d.device_id, d.nome, d.ativo, d.criado_em, d.atualizado_em,
      (SELECT MAX(e.acionado_em) FROM emergencias e WHERE e.dispositivo_id = d.id) AS ultimo_acionamento
     FROM dispositivos d WHERE d.id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export async function buscarConfiguracao(dispositivoId) {
  const { rows } = await pool.query(
    'SELECT mensagem, endereco, latitude, longitude, atualizado_em FROM configuracoes WHERE dispositivo_id = $1',
    [dispositivoId],
  );
  return rows[0] ?? null;
}

export async function salvarConfiguracao(dispositivoId, dados) {
  const { rows } = await pool.query(
    `INSERT INTO configuracoes (dispositivo_id, mensagem, endereco, latitude, longitude)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (dispositivo_id) DO UPDATE SET
       mensagem = EXCLUDED.mensagem, endereco = EXCLUDED.endereco,
       latitude = EXCLUDED.latitude, longitude = EXCLUDED.longitude, atualizado_em = NOW()
     RETURNING mensagem, endereco, latitude, longitude, atualizado_em`,
    [dispositivoId, dados.mensagem, dados.endereco, dados.latitude, dados.longitude],
  );
  await pool.query('UPDATE dispositivos SET atualizado_em = NOW() WHERE id = $1', [dispositivoId]);
  return rows[0];
}

export async function listarContatos(dispositivoId) {
  const { rows } = await pool.query(
    'SELECT id, email, criado_em FROM contatos WHERE dispositivo_id = $1 ORDER BY criado_em',
    [dispositivoId],
  );
  return rows;
}

export async function contarContatos(dispositivoId) {
  const { rows } = await pool.query('SELECT COUNT(*)::int AS total FROM contatos WHERE dispositivo_id = $1', [dispositivoId]);
  return rows[0].total;
}

export async function criarContato(dispositivoId, email) {
  const { rows } = await pool.query(
    'INSERT INTO contatos (dispositivo_id, email) VALUES ($1, $2) RETURNING id, email, criado_em',
    [dispositivoId, email],
  );
  return rows[0];
}

export async function atualizarContato(dispositivoId, contatoId, email) {
  const { rows } = await pool.query(
    `UPDATE contatos SET email = $1 WHERE id = $2 AND dispositivo_id = $3
     RETURNING id, email, criado_em`,
    [email, contatoId, dispositivoId],
  );
  return rows[0] ?? null;
}

export async function removerContato(dispositivoId, contatoId) {
  const resultado = await pool.query('DELETE FROM contatos WHERE id = $1 AND dispositivo_id = $2', [contatoId, dispositivoId]);
  return resultado.rowCount > 0;
}

export async function criarEmergencia(dispositivoId, configuracao, quantidade, acionadoEm) {
  const { rows } = await pool.query(
    `INSERT INTO emergencias
      (dispositivo_id, acionado_em, status, mensagem_enviada, endereco_enviado,
       latitude_enviada, longitude_enviada, quantidade_destinatarios)
     VALUES ($1, $2, 'recebido', $3, $4, $5, $6, $7) RETURNING *`,
    [dispositivoId, acionadoEm, configuracao?.mensagem, configuracao?.endereco,
      configuracao?.latitude, configuracao?.longitude, quantidade],
  );
  return rows[0];
}

export async function atualizarEmergencia(id, status, erro = null) {
  const { rows } = await pool.query(
    'UPDATE emergencias SET status = $1, erro = $2 WHERE id = $3 RETURNING *',
    [status, erro, id],
  );
  return rows[0];
}

export async function listarEmergencias(dispositivoId) {
  const { rows } = await pool.query(
    `SELECT id, acionado_em, recebido_pelo_servidor_em, status, mensagem_enviada,
      endereco_enviado, latitude_enviada, longitude_enviada, quantidade_destinatarios, erro
     FROM emergencias WHERE dispositivo_id = $1 ORDER BY acionado_em DESC`,
    [dispositivoId],
  );
  return rows;
}
