import {
  atualizarContato,
  buscarConfiguracao,
  buscarDispositivoPorId,
  contarContatos,
  criarContato,
  listarContatos,
  listarEmergencias,
  removerContato,
  salvarConfiguracao,
} from '../repositories/sosRepository.js';
import { processarEmergencia } from '../services/emergenciaService.js';
import { enviarEmailDeTeste } from '../services/emailService.js';

const emailValido = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const uuidValido = (valor) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(valor);
const ocultarDeviceId = (valor) => valor.length <= 4 ? '****' : `${valor.slice(0, 4)}${'*'.repeat(Math.min(valor.length - 4, 8))}`;

export async function obterDispositivo(req, res) {
  const dispositivo = await buscarDispositivoPorId(req.session.dispositivoId);
  if (!dispositivo) return res.status(404).json({ erro: 'Dispositivo não encontrado.' });
  return res.json({
    nome: dispositivo.nome,
    deviceId: ocultarDeviceId(dispositivo.device_id),
    ativo: dispositivo.ativo,
    atualizadoEm: dispositivo.atualizado_em,
    ultimoAcionamento: dispositivo.ultimo_acionamento,
  });
}

export async function obterConfiguracoes(req, res) {
  return res.json(await buscarConfiguracao(req.session.dispositivoId));
}

export async function atualizarConfiguracoes(req, res) {
  const mensagem = String(req.body.mensagem || '').trim();
  const endereco = String(req.body.endereco || '').trim();
  const latitude = req.body.latitude === '' || req.body.latitude == null ? null : Number(req.body.latitude);
  const longitude = req.body.longitude === '' || req.body.longitude == null ? null : Number(req.body.longitude);

  if (!mensagem || mensagem.length > 500) return res.status(400).json({ erro: 'A mensagem deve possuir entre 1 e 500 caracteres.' });
  if (!endereco) return res.status(400).json({ erro: 'Informe o endereço.' });
  if ((latitude == null) !== (longitude == null)) return res.status(400).json({ erro: 'Informe latitude e longitude juntas ou deixe ambas vazias.' });
  if (latitude != null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) return res.status(400).json({ erro: 'Latitude inválida.' });
  if (longitude != null && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180)) return res.status(400).json({ erro: 'Longitude inválida.' });

  return res.json({ sucesso: true, configuracao: await salvarConfiguracao(req.session.dispositivoId, { mensagem, endereco, latitude, longitude }) });
}

export async function obterContatos(req, res) {
  return res.json(await listarContatos(req.session.dispositivoId));
}

export async function adicionarContato(req, res) {
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!emailValido(email)) return res.status(400).json({ erro: 'Informe um endereço de e-mail válido.' });
  if (await contarContatos(req.session.dispositivoId) >= 5) return res.status(400).json({ erro: 'O limite de 5 e-mails foi atingido.' });
  try {
    return res.status(201).json(await criarContato(req.session.dispositivoId, email));
  } catch (erro) {
    if (erro.code === '23505') return res.status(409).json({ erro: 'Este e-mail já está cadastrado.' });
    throw erro;
  }
}

export async function editarContato(req, res) {
  if (!uuidValido(req.params.id)) return res.status(400).json({ erro: 'Identificador de contato inválido.' });
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!emailValido(email)) return res.status(400).json({ erro: 'Informe um endereço de e-mail válido.' });
  try {
    const contato = await atualizarContato(req.session.dispositivoId, req.params.id, email);
    return contato ? res.json(contato) : res.status(404).json({ erro: 'Contato não encontrado.' });
  } catch (erro) {
    if (erro.code === '23505') return res.status(409).json({ erro: 'Este e-mail já está cadastrado.' });
    throw erro;
  }
}

export async function excluirContato(req, res) {
  if (!uuidValido(req.params.id)) return res.status(400).json({ erro: 'Identificador de contato inválido.' });
  return await removerContato(req.session.dispositivoId, req.params.id)
    ? res.status(204).end()
    : res.status(404).json({ erro: 'Contato não encontrado.' });
}

export async function obterEmergencias(req, res) {
  return res.json(await listarEmergencias(req.session.dispositivoId));
}

export async function simularSos(req, res) {
  const dispositivo = await buscarDispositivoPorId(req.session.dispositivoId);
  const emergencia = await processarEmergencia(dispositivo);
  return res.status(201).json({ sucesso: emergencia.status === 'emails_enviados', mensagem: 'Acionamento processado.', emergencia });
}

export async function testarEmail(req, res) {
  const [dispositivo, configuracao, contatos] = await Promise.all([
    buscarDispositivoPorId(req.session.dispositivoId),
    buscarConfiguracao(req.session.dispositivoId),
    listarContatos(req.session.dispositivoId),
  ]);
  if (!contatos.length) return res.status(400).json({ erro: 'Cadastre ao menos um contato antes do teste.' });
  const resultado = await enviarEmailDeTeste({ dispositivo, configuracao, contatos });
  return res.status(resultado.falhas ? 502 : 200).json({
    sucesso: resultado.falhas === 0,
    mensagem: resultado.falhas ? 'Alguns e-mails de teste falharam.' : 'E-mails de teste enviados.',
    enviados: resultado.sucessos,
    falhas: resultado.falhas,
  });
}
