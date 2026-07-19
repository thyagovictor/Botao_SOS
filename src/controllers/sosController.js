import { buscarDispositivoPorDeviceId } from '../repositories/sosRepository.js';
import { processarEmergencia } from '../services/emergenciaService.js';
import { compararHashSecreto } from '../utils/hash.js';

export async function receberSos(req, res) {
  const { deviceId, deviceSecret } = req.body;
  if (!deviceId || !deviceSecret) return res.status(400).json({ erro: 'Envie deviceId e deviceSecret.' });

  const dispositivo = await buscarDispositivoPorDeviceId(String(deviceId));
  if (!dispositivo) return res.status(401).json({ erro: 'Credenciais do dispositivo inválidas.' });
  if (!await compararHashSecreto(String(deviceSecret), dispositivo.device_secret_hash)) {
    return res.status(401).json({ erro: 'Credenciais do dispositivo inválidas.' });
  }
  if (!dispositivo.ativo) return res.status(403).json({ erro: 'Dispositivo inativo.' });

  const emergencia = await processarEmergencia(dispositivo);
  return res.status(201).json({
    sucesso: emergencia.status === 'emails_enviados',
    mensagem: 'SOS recebido e e-mails processados',
    emergenciaId: emergencia.id,
    destinatarios: emergencia.quantidade_destinatarios,
    status: emergencia.status,
  });
}
