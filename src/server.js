import { criarApp } from './app.js';
import { env, validarVariaveisDeAmbiente } from './config/env.js';
import { verificarBanco } from './config/database.js';

try {
  validarVariaveisDeAmbiente();
  await verificarBanco();
  const app = criarApp();

  app.listen(env.port, '0.0.0.0', () => {
    console.log(`Servidor disponível em http://localhost:${env.port}`);
  });
} catch (erro) {
  console.error(`Não foi possível iniciar o servidor: ${erro.message}`);
  process.exit(1);
}
