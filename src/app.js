import express from 'express';
import session from 'express-session';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from './config/env.js';
import { pool } from './config/database.js';
import apiRoutes from './routes/apiRoutes.js';

const diretorioAtual = path.dirname(fileURLToPath(import.meta.url));
const diretorioPublico = path.join(diretorioAtual, 'public');

export function criarApp() {
  const app = express();
  if (env.nodeEnv === 'production') app.set('trust proxy', 1);

  app.use(express.json());
  app.use(session({
    name: 'sos.sid',
    secret: env.sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.nodeEnv === 'production',
      maxAge: 1000 * 60 * 60 * 4,
    },
  }));
  app.use(express.static(diretorioPublico));

  app.get('/painel', (req, res) => {
    if (!req.session?.dispositivoId) return res.redirect('/');
    return res.sendFile(path.join(diretorioAtual, 'views', 'painel.html'));
  });

  app.get('/api/status', (_req, res) => {
    res.json({
      online: true,
      mensagem: 'Servidor SOS funcionando',
      horario: new Date().toISOString(),
    });
  });

  // O Render usa esta rota para confirmar que servidor e banco estão disponíveis.
  app.get('/api/health', async (_req, res) => {
    try {
      await pool.query('SELECT 1');
      return res.json({ online: true, bancoDeDados: true });
    } catch {
      return res.status(503).json({ online: true, bancoDeDados: false });
    }
  });

  app.use('/api', apiRoutes);

  app.use((_req, res) => {
    res.status(404).json({
      erro: 'Rota não encontrada',
      mensagem: 'Verifique o endereço e o método HTTP utilizados.',
    });
  });

  // O Express identifica JSON malformado antes de chegar aos controllers.
  app.use((erro, _req, res, _next) => {
    if (erro instanceof SyntaxError && erro.status === 400 && 'body' in erro) {
      return res.status(400).json({
        erro: 'JSON inválido',
        mensagem: 'Revise a sintaxe do corpo enviado.',
      });
    }

    console.error('Erro inesperado:', erro);
    return res.status(500).json({
      erro: 'Erro interno do servidor',
      mensagem: 'Ocorreu um erro inesperado.',
    });
  });

  return app;
}
