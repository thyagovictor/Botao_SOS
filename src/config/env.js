import 'dotenv/config';

const variaveisObrigatorias = [
  'DATABASE_URL',
  'SESSION_SECRET',
  'RESEND_API_KEY',
  'EMAIL_REMETENTE',
];

export function validarVariaveisDeAmbiente() {
  const ausentes = variaveisObrigatorias.filter((nome) => !process.env[nome]);

  if (ausentes.length > 0) {
    throw new Error(
      `Preencha as seguintes variaveis no arquivo .env: ${ausentes.join(', ')}`,
    );
  }

  if (process.env.SESSION_SECRET.length < 16) {
    throw new Error('SESSION_SECRET deve possuir pelo menos 16 caracteres.');
  }
}

export const env = {
  port: Number(process.env.PORT) || 3000,
  databaseUrl: process.env.DATABASE_URL,
  sessionSecret: process.env.SESSION_SECRET,
  resendApiKey: process.env.RESEND_API_KEY,
  emailRemetente: process.env.EMAIL_REMETENTE,
  nodeEnv: process.env.NODE_ENV || 'development',
};
