import { buscarDispositivoPorCodigo } from '../repositories/sosRepository.js';
import { compararHashSecreto, criarHashDeBusca } from '../utils/hash.js';

export async function acessar(req, res) {
  const codigo = String(req.body.codigo || '').trim().toUpperCase();
  if (!codigo) return res.status(400).json({ erro: 'Informe o código de acesso.' });

  const dispositivo = await buscarDispositivoPorCodigo(criarHashDeBusca(codigo));
  const valido = dispositivo && await compararHashSecreto(codigo, dispositivo.codigo_acesso_hash);
  if (!valido || !dispositivo.ativo) {
    return res.status(401).json({ erro: 'Código inválido ou botão inativo.' });
  }

  await new Promise((resolve, reject) => req.session.regenerate((erro) => erro ? reject(erro) : resolve()));
  req.session.dispositivoId = dispositivo.id;
  await new Promise((resolve, reject) => req.session.save((erro) => erro ? reject(erro) : resolve()));
  return res.json({ sucesso: true, redirecionarPara: '/painel' });
}

export function sair(req, res) {
  req.session.destroy(() => {
    res.clearCookie('sos.sid');
    res.json({ sucesso: true });
  });
}
