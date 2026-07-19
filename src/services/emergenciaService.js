import {
  atualizarEmergencia,
  buscarConfiguracao,
  criarEmergencia,
  listarContatos,
} from '../repositories/sosRepository.js';
import { enviarAlerta } from './emailService.js';

export async function processarEmergencia(dispositivo, acionadoEm = new Date()) {
  const [configuracao, contatos] = await Promise.all([
    buscarConfiguracao(dispositivo.id),
    listarContatos(dispositivo.id),
  ]);
  let emergencia = await criarEmergencia(
    dispositivo.id,
    configuracao,
    contatos.length,
    acionadoEm,
  );

  if (contatos.length === 0) {
    return atualizarEmergencia(emergencia.id, 'sem_contatos', 'Nenhum contato cadastrado.');
  }
  if (!configuracao?.mensagem || !configuracao?.endereco) {
    return atualizarEmergencia(emergencia.id, 'configuracao_incompleta', 'Mensagem ou endereço não configurado.');
  }

  emergencia = await atualizarEmergencia(emergencia.id, 'preparando_envio');
  emergencia = await atualizarEmergencia(emergencia.id, 'enviando_emails');
  const resultado = await enviarAlerta({ dispositivo, configuracao, contatos, acionadoEm });

  const status = resultado.falhas === 0
    ? 'emails_enviados'
    : resultado.sucessos > 0 ? 'envio_parcial' : 'erro_envio';
  const erro = resultado.erros.length ? resultado.erros.join(' | ') : null;
  return atualizarEmergencia(emergencia.id, status, erro);
}
