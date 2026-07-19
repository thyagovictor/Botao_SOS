import { Resend } from 'resend';
import { env } from '../config/env.js';

const resend = new Resend(env.resendApiKey);

function escaparHtml(valor = '') {
  return String(valor).replace(/[&<>'"]/g, (caractere) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;',
  })[caractere]);
}

function criarLinkMapa(configuracao) {
  if (configuracao.latitude == null || configuracao.longitude == null) return null;
  return `https://www.google.com/maps?q=${configuracao.latitude},${configuracao.longitude}`;
}

async function enviarSeparadamente(contatos, assunto, html) {
  const resultados = await Promise.allSettled(contatos.map(async ({ email }) => {
    const { error } = await resend.emails.send({ from: env.emailRemetente, to: email, subject: assunto, html });
    if (error) throw new Error(error.message);
  }));
  const erros = resultados.filter((item) => item.status === 'rejected').map((item) => item.reason.message);
  return { sucessos: resultados.length - erros.length, falhas: erros.length, erros };
}

export async function enviarAlerta({ dispositivo, configuracao, contatos, acionadoEm }) {
  const mapa = criarLinkMapa(configuracao);
  const html = `
    <h1>Alerta de emergência</h1>
    <p><strong>${escaparHtml(dispositivo.nome)}</strong></p>
    <p>${escaparHtml(configuracao.mensagem)}</p>
    <p><strong>Horário:</strong> ${escaparHtml(new Date(acionadoEm).toLocaleString('pt-BR'))}</p>
    <p><strong>Endereço:</strong> ${escaparHtml(configuracao.endereco)}</p>
    ${mapa ? `<p><a href="${mapa}">Abrir localização no Google Maps</a></p>` : ''}
    <p>Este alerta foi gerado por um protótipo universitário, não certificado para emergências reais.</p>`;
  return enviarSeparadamente(contatos, 'ALERTA: botão SOS acionado', html);
}

export async function enviarEmailDeTeste({ dispositivo, configuracao, contatos }) {
  const html = `<h1>Teste do botão SOS</h1><p>Este é apenas um teste do protótipo universitário <strong>${escaparHtml(dispositivo.nome)}</strong>.</p><p>Nenhuma emergência real foi registrada.</p>`;
  return enviarSeparadamente(contatos, 'Teste do protótipo do botão SOS', html);
}
