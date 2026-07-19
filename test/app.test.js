import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

process.env.DATABASE_URL = 'postgresql://teste:teste@localhost:5432/teste';
process.env.SESSION_SECRET = 'segredo-de-sessao-usado-apenas-nos-testes';
process.env.RESEND_API_KEY = 're_teste';
process.env.EMAIL_REMETENTE = 'Sistema SOS <onboarding@resend.dev>';
process.env.NODE_ENV = 'test';

const { criarApp } = await import('../src/app.js');
const { criarHashSecreto, compararHashSecreto } = await import('../src/utils/hash.js');
let servidor;
let urlBase;

before(() => {
  servidor = criarApp().listen(0);
  urlBase = `http://127.0.0.1:${servidor.address().port}`;
});
after(() => servidor.close());

test('hash secreto aceita o valor correto e rejeita outro', async () => {
  const hash = await criarHashSecreto('segredo-correto');
  assert.equal(await compararHashSecreto('segredo-correto', hash), true);
  assert.equal(await compararHashSecreto('segredo-errado', hash), false);
  assert.doesNotMatch(hash, /segredo-correto/);
});

test('GET / entrega o formulário de código', async () => {
  const resposta = await fetch(`${urlBase}/`);
  const html = await resposta.text();
  assert.equal(resposta.status, 200);
  assert.match(html, /Acessar meu botão/);
});

test('GET /api/status responde online', async () => {
  const resposta = await fetch(`${urlBase}/api/status`);
  const dados = await resposta.json();
  assert.equal(dados.online, true);
});

test('painel redireciona sem sessão', async () => {
  const resposta = await fetch(`${urlBase}/painel`, { redirect: 'manual' });
  assert.equal(resposta.status, 302);
});

test('API do painel rejeita acesso sem sessão', async () => {
  const resposta = await fetch(`${urlBase}/api/painel/dispositivo`);
  assert.equal(resposta.status, 401);
});

test('API do ESP32 valida campos antes de consultar o banco', async () => {
  const resposta = await fetch(`${urlBase}/api/sos`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
  });
  assert.equal(resposta.status, 400);
});

test('JSON inválido recebe mensagem clara', async () => {
  const resposta = await fetch(`${urlBase}/api/sos`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{',
  });
  const dados = await resposta.json();
  assert.equal(resposta.status, 400);
  assert.equal(dados.erro, 'JSON inválido');
});
