CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS dispositivos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id VARCHAR(100) UNIQUE NOT NULL,
  codigo_acesso_busca CHAR(64) UNIQUE NOT NULL,
  codigo_acesso_hash TEXT NOT NULL,
  device_secret_hash TEXT NOT NULL,
  nome VARCHAR(150) NOT NULL,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS configuracoes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dispositivo_id UUID UNIQUE NOT NULL REFERENCES dispositivos(id) ON DELETE CASCADE,
  mensagem VARCHAR(500) NOT NULL DEFAULT 'Preciso de ajuda. O botão de emergência foi acionado.',
  endereco VARCHAR(300) NOT NULL DEFAULT '',
  latitude NUMERIC(9,6),
  longitude NUMERIC(9,6),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS contatos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dispositivo_id UUID NOT NULL REFERENCES dispositivos(id) ON DELETE CASCADE,
  email VARCHAR(254) NOT NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (dispositivo_id, email)
);

CREATE TABLE IF NOT EXISTS emergencias (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dispositivo_id UUID NOT NULL REFERENCES dispositivos(id) ON DELETE RESTRICT,
  acionado_em TIMESTAMPTZ NOT NULL,
  recebido_pelo_servidor_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status VARCHAR(30) NOT NULL,
  mensagem_enviada VARCHAR(500),
  endereco_enviado VARCHAR(300),
  latitude_enviada NUMERIC(9,6),
  longitude_enviada NUMERIC(9,6),
  quantidade_destinatarios INTEGER NOT NULL DEFAULT 0,
  erro TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_emergencias_dispositivo_data
  ON emergencias (dispositivo_id, acionado_em DESC);
