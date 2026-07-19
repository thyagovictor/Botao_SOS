# Protótipo universitário do Botão SOS

Sistema didático que demonstra uma arquitetura IoT simples. Um botão ESP32 envia um SOS ao servidor; o servidor registra o acionamento no PostgreSQL e envia e-mails pelo Resend. Antes disso, o responsável acessa um painel com o código escrito no botão e configura contatos, mensagem e localização.

> **Não é um sistema real ou certificado de emergência.** Este protótipo não possui disponibilidade, redundância ou garantias adequadas para proteger vidas.

## Credenciais diferentes

Cada dispositivo possui duas credenciais independentes:

- **Código de acesso:** exemplo `SOS-7K4P-29QX`. Pode estar escrito no botão e serve apenas para entrar no site. O banco guarda um hash, não o código aberto.
- **Chave interna do ESP32:** valor longo usado somente em `POST /api/sos`. Não aparece no navegador, painel, histórico ou respostas. O banco também guarda apenas seu hash.

O código visível nunca autentica o ESP32.

## Tecnologias e arquitetura

Node.js, Express, JavaScript, HTML, CSS, dotenv, Resend, PostgreSQL, `pg` e `express-session`. Não há React, TypeScript, Docker, ORM ou microserviços.

```text
Navegador → sessão HTTP-only → APIs do painel ┐
                                               ├→ PostgreSQL
ESP32 → deviceId + segredo → API /api/sos ────┘       ↓
                                                   Resend
```

As sessões ficam na memória do processo Node.js, uma escolha simples para o protótipo. Ao reiniciar o servidor, é necessário entrar novamente; dispositivos, contatos, configurações e histórico continuam no PostgreSQL.

## Estrutura

```text
database/schema.sql                 Estrutura das quatro tabelas
scripts/migrar.js                   Executa a migração
scripts/criar-dispositivo.js        Cadastro inicial pelo terminal
src/
├── app.js e server.js              Express, sessão e inicialização
├── config/                         Ambiente e PostgreSQL
├── controllers/                    Acesso, painel e ESP32
├── middleware/                     Proteção das rotas do painel
├── repositories/                   Consultas SQL
├── routes/                         Rotas HTTP
├── services/                       Emergências e Resend
├── utils/                          Criação e comparação de hashes
├── public/                         CSS e JavaScript do navegador
└── views/painel.html               Painel protegido
test/app.test.js                    Testes automatizados sem banco real
tests/testar-esp32.js               Simulador do ESP32
```

## Banco de dados

- `dispositivos`: identificação, hashes, nome e estado ativo;
- `configuracoes`: mensagem, endereço e coordenadas;
- `contatos`: até cinco e-mails por dispositivo;
- `emergencias`: cópia da mensagem/localização, destinatários, status e erro.

Salvar uma cópia na emergência mantém o histórico correto mesmo após novas configurações.

## 1. Instalação

Instale uma versão LTS do [Node.js](https://nodejs.org/) e uma versão suportada do [PostgreSQL](https://www.postgresql.org/download/windows/). Durante a instalação do PostgreSQL, anote a senha do usuário `postgres`.

No PowerShell, entre na pasta e instale as dependências:

```powershell
npm.cmd install
```

Use `npm.cmd` se o PowerShell bloquear `npm.ps1`. No Prompt de Comando ou em um PowerShell que permita scripts, `npm install` também funciona.

## 2. Criar o banco

Use pgAdmin ou o `psql` para criar um banco vazio chamado `botao_sos`:

```sql
CREATE DATABASE botao_sos;
```

## 3. Configurar o ambiente

```powershell
Copy-Item .env.example .env
```

Edite `.env`:

```env
PORT=3000
DATABASE_URL=postgresql://postgres:SUA_SENHA@localhost:5432/botao_sos
SESSION_SECRET=uma-frase-longa-aleatoria-com-mais-de-16-caracteres
RESEND_API_KEY=re_sua_chave
EMAIL_REMETENTE=Sistema SOS <onboarding@resend.dev>
NODE_ENV=development

TEST_DEVICE_ID=ESP32-CASA-001
TEST_DEVICE_SECRET=segredo-usado-no-dispositivo-de-teste
```

Se a senha possuir caracteres especiais, eles precisam estar codificados para URL. O `.env` está no `.gitignore` e nunca deve ir ao GitHub.

## 4. Resend

Crie uma chave no painel do Resend e informe-a em `RESEND_API_KEY`. O remetente de testes `onboarding@resend.dev` geralmente só envia para o e-mail proprietário da conta. Para outros destinatários, verifique um domínio e altere `EMAIL_REMETENTE`.

Os contatos são enviados separadamente, portanto um destinatário não vê os demais. O painel informa sucesso total ou falhas; os logs do Resend e a caixa de spam ajudam a confirmar a entrega.

## 5. Migração e dispositivo inicial

Com o PostgreSQL funcionando:

```powershell
npm.cmd run db:migrar
npm.cmd run criar:dispositivo
```

O segundo comando solicita:

1. nome do botão/residência;
2. `deviceId`, por exemplo `ESP32-CASA-001`;
3. código visível, por exemplo `SOS-7K4P-29QX`;
4. chave secreta interna, com pelo menos 12 caracteres.

Guarde a chave interna para o futuro firmware e para `TEST_DEVICE_SECRET`. Ela não poderá ser recuperada do banco. O terminal mostra somente o código visível após o cadastro.

## 6. Iniciar

```powershell
npm.cmd run dev
```

Ou:

```powershell
npm.cmd start
```

Abra `http://localhost:3000`.

## Teste 1 — acesso e persistência

1. Digite o código visível criado pelo script.
2. Cadastre até cinco contatos.
3. Cadastre uma mensagem com no máximo 500 caracteres.
4. Informe um endereço; latitude e longitude são opcionais, mas devem ser fornecidas juntas.
5. Salve, saia e entre novamente.
6. Confirme que os dados continuam salvos.

O cookie de sessão é HTTP-only e permite acesso somente ao dispositivo associado. Use **Sair** para encerrar.

## Teste 2 — painel

- **Enviar e-mail de teste:** envia aos contatos, identificando claramente que não é emergência, e não cria histórico.
- **Simular acionamento:** cria uma emergência, envia alertas e registra resultado e quantidade de destinatários.
- **Atualizar histórico:** mostra registros do mais recente para o mais antigo.

Estados possíveis: `recebido`, `preparando_envio`, `enviando_emails`, `emails_enviados`, `envio_parcial`, `erro_envio`, `sem_contatos` e `configuracao_incompleta`.

## Teste 3 — Postman ou Insomnia como ESP32

```text
POST http://localhost:3000/api/sos
Content-Type: application/json
```

```json
{
  "deviceId": "ESP32-CASA-001",
  "deviceSecret": "SEGREDO_DO_DISPOSITIVO"
}
```

Teste também:

- segredo incorreto: HTTP 401 com mensagem genérica;
- `deviceId` inexistente: HTTP 401;
- campos ausentes: HTTP 400;
- dispositivo inativo: HTTP 403;
- sem contatos: emergência preservada como `sem_contatos`;
- falha do Resend: `erro_envio` ou `envio_parcial` no histórico.

Nenhuma resposta devolve código visível, segredo ou contatos.

## Firmware do ESP32

O firmware integrado está em:

```text
firmware/esp32_botao_sos/esp32_botao_sos.ino
```

Abra esse arquivo na Arduino IDE e configure:

```cpp
const char* WIFI_NOME = "NOME_DA_REDE";
const char* WIFI_SENHA = "SENHA_DA_REDE";
const char* DEVICE_ID = "ESP32-CASA-001";
const char* DEVICE_SECRET = "CHAVE_INTERNA_CADASTRADA";
const char* URL_SERVIDOR = "http://IP_DO_COMPUTADOR:3000/api/sos";
```

`DEVICE_ID` e `DEVICE_SECRET` devem ser exatamente os valores informados ao executar `npm.cmd run criar:dispositivo`. O código visível usado para acessar o site não deve ser colocado no firmware.

Para descobrir o IPv4 do computador no Windows:

```powershell
ipconfig
```

Use o endereço IPv4 do adaptador conectado à mesma rede do ESP32. `localhost` e `127.0.0.1` não funcionam no ESP32, pois apontariam para o próprio microcontrolador. Mantenha o servidor ligado com `npm.cmd start` e permita a porta 3000 no Firewall do Windows se a conexão local for bloqueada.

O firmware:

- envia `deviceId` e `deviceSecret` em JSON para `POST /api/sos`;
- não imprime a chave secreta no Monitor Serial;
- tenta reconectar ao Wi-Fi antes do envio;
- usa tempos limite para não aguardar indefinidamente;
- toca um sinal longo no sucesso e dois sinais curtos no erro;
- evita acionamentos repetidos em um intervalo de dois segundos.

Para este protótipo local, a comunicação é HTTP. Em uma hospedagem futura, utilize uma URL HTTPS e adapte o firmware para `WiFiClientSecure` com validação adequada do certificado.

## Teste 4 — script JavaScript

Preencha `TEST_DEVICE_ID` e `TEST_DEVICE_SECRET` somente no `.env`, deixe o servidor ligado e execute:

```powershell
npm.cmd run test:esp32
```

O script imprime status HTTP, resposta e sucesso ou erro.

## Testes automatizados

```powershell
npm.cmd test
```

Os testes verificam hashes, página, status, proteção do painel, campos do ESP32 e JSON inválido sem acessar o banco real nem enviar e-mail.

## Rotas

Públicas: `GET /`, `POST /api/acesso`, `GET /api/status`, `POST /api/sos`.

Autenticadas: `GET /painel`, APIs de dispositivo, configurações, contatos e histórico sob `/api/painel`, além de `POST /api/painel/simular-sos`, `POST /api/painel/testar-email` e `POST /api/logout`.

## Erros comuns

- **`npm` bloqueado:** use `npm.cmd`.
- **Falha ao conectar ao banco:** confirme o serviço PostgreSQL, banco, usuário, senha, porta e `DATABASE_URL`.
- **Tabelas não existem:** execute `npm.cmd run db:migrar`.
- **Código inválido:** use o código visível, não o segredo do ESP32.
- **E-mail falhou:** confira chave, remetente autorizado, contatos, logs do Resend e spam.
- **Sessão encerrou ao reiniciar:** comportamento esperado do protótipo.

## Deploy futuro

Use um serviço Node.js e um PostgreSQL gerenciado, configure as variáveis de ambiente no provedor e execute a migração uma vez. Use HTTPS e `NODE_ENV=production` para ativar cookie seguro. Uma evolução importante seria guardar sessões no PostgreSQL/Redis e aplicar limite de requisições.

### Hospedagem no Render com banco Supabase

O arquivo `render.yaml` já contém a configuração pública do serviço. Nenhuma chave secreta é armazenada nele.

#### 1. Criar o banco no Supabase

1. Crie uma conta e um projeto em `https://supabase.com`.
2. Guarde com segurança a senha do banco definida durante a criação.
3. No painel do projeto, abra **SQL Editor**.
4. Abra localmente `database/schema.sql`, copie todo o conteúdo, cole no SQL Editor e execute uma vez.

Isso cria as tabelas e índices. O banco padrão do projeto Supabase se chama `postgres`; não é necessário criar um banco chamado `botao_sos` dentro dele.

#### 2. Obter a conexão correta

No topo do projeto Supabase, clique em **Connect** e copie a conexão **Session pooler**. Ela usa o Supavisor na porta `5432` e tem formato semelhante a:

```text
postgresql://postgres.REFERENCIA_DO_PROJETO:SENHA@aws-0-REGIAO.pooler.supabase.com:5432/postgres
```

Use exatamente o endereço fornecido pelo painel. Para um backend persistente no Render, o Session pooler é uma opção compatível também com redes IPv4. Não copie essa URL para o GitHub.

#### 3. Criar o dispositivo no Supabase

Temporariamente, coloque a URL do Session pooler em `DATABASE_URL` no `.env` local e execute:

```powershell
npm.cmd run criar:dispositivo
```

O script criará o dispositivo diretamente no Supabase. Depois, mantenha o código visível e a chave interna guardados nos locais apropriados. A chave interna não pode ser recuperada do hash.

#### 4. Enviar o projeto ao GitHub

Crie um repositório e envie os arquivos do projeto. Antes do envio, confirme que `.env` não aparece entre os arquivos versionados. `node_modules` também não deve ser enviado.

#### 5. Criar o Web Service no Render

1. Crie uma conta em `https://render.com` e conecte o GitHub.
2. Clique em **New → Blueprint** para usar `render.yaml`, ou em **New → Web Service** e selecione o repositório.
3. Em uma configuração manual, use:
   - Runtime: `Node`;
   - Build Command: `npm ci`;
   - Start Command: `npm start`;
   - Health Check Path: `/api/health`.
4. Escolha o plano apropriado para os testes.

O Render fornece a variável `PORT` automaticamente. O servidor já escuta essa porta em `0.0.0.0`.

#### 6. Configurar variáveis no Render

Em **Environment**, configure:

```text
NODE_ENV=production
DATABASE_URL=URL_SESSION_POOLER_DO_SUPABASE
SESSION_SECRET=UMA_FRASE_LONGA_E_ALEATORIA
RESEND_API_KEY=CHAVE_DO_RESEND
EMAIL_REMETENTE=Sistema SOS <onboarding@resend.dev>
```

Se o Blueprint gerar `SESSION_SECRET`, não é preciso substituí-lo. Não configure `TEST_DEVICE_SECRET` no Render: ele é necessário apenas no teste local do simulador ESP32.

Salve escolhendo **Save, rebuild, and deploy**. Quando o deploy terminar, teste:

```text
https://NOME-DO-SERVICO.onrender.com/api/health
```

A resposta saudável contém `online: true` e `bancoDeDados: true`.

#### 7. Atualizar o ESP32

Depois do deploy, substitua no firmware:

```cpp
const char* URL_SERVIDOR = "https://NOME-DO-SERVICO.onrender.com/api/sos";
```

O firmware incluído detecta automaticamente URLs `http://` e `https://`. Para simplificar a demonstração acadêmica, ele usa `setInsecure()` na conexão HTTPS: o tráfego é criptografado, mas o ESP32 não confirma a identidade do servidor. Em uma evolução real, instale o certificado raiz no firmware e remova `setInsecure()`. Valide primeiro toda a comunicação local antes do teste remoto.

#### Observações dos planos gratuitos

Serviços gratuitos podem suspender a execução após um período sem tráfego e demorar para responder na primeira solicitação seguinte. Como este é um protótipo acadêmico, isso pode ser aceitável para demonstrações, mas não é adequado para uma emergência real. A sessão do painel também é mantida na memória do processo e será perdida quando o Render reiniciar o serviço; os dados do Supabase continuam preservados.

## Limitações acadêmicas

- sessão mantida apenas em memória;
- sem painel administrativo completo ou recuperação de credenciais;
- sem tentativas automáticas de e-mail;
- sem auditoria avançada, rate limiting ou redundância;
- depende de internet, PostgreSQL e Resend;
- não substitui serviços de emergência.
