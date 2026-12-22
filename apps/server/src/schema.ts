/**
 * Tabelas do UCOP. O texto roda igual nos dois bancos: SQLite (no PC) e Postgres (Neon, no
 * site). Por isso booleanos são INTEGER, datas são TEXT em ISO 8601 e fichas são JSON em TEXT.
 */
export const SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id            TEXT PRIMARY KEY,
    email         TEXT NOT NULL UNIQUE,
    name          TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at    TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS campaigns (
    id              TEXT PRIMARY KEY,
    name            TEXT NOT NULL,
    owner_id        TEXT NOT NULL REFERENCES users(id),
    invite_code     TEXT NOT NULL UNIQUE,
    active_scene_id TEXT,
    created_at      TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS members (
    campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role        TEXT NOT NULL CHECK (role IN ('gm', 'player')),
    joined_at   TEXT NOT NULL,
    PRIMARY KEY (campaign_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS scenes (
    id             TEXT PRIMARY KEY,
    campaign_id    TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    name           TEXT NOT NULL,
    background_url TEXT,
    grid_size      INTEGER NOT NULL,
    width          INTEGER NOT NULL,
    height         INTEGER NOT NULL,
    created_at     TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_scenes_campaign ON scenes(campaign_id);

  CREATE TABLE IF NOT EXISTS tokens (
    id         TEXT PRIMARY KEY,
    scene_id   TEXT NOT NULL REFERENCES scenes(id) ON DELETE CASCADE,
    name       TEXT NOT NULL,
    x          INTEGER NOT NULL,
    y          INTEGER NOT NULL,
    size       INTEGER NOT NULL,
    color      TEXT NOT NULL,
    image_url  TEXT,
    owner_id   TEXT REFERENCES users(id) ON DELETE SET NULL,
    hidden     INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_tokens_scene ON tokens(scene_id);

  CREATE TABLE IF NOT EXISTS sheets (
    id          TEXT PRIMARY KEY,
    campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    owner_id    TEXT REFERENCES users(id) ON DELETE SET NULL,
    system      TEXT NOT NULL,
    name        TEXT NOT NULL,
    data        TEXT NOT NULL,
    created_at  TEXT NOT NULL,
    updated_at  TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_sheets_campaign ON sheets(campaign_id);

  -- Personagens da conta, fora de mesas. O id nasce no aparelho, por isso só é único por usuário.
  CREATE TABLE IF NOT EXISTS characters (
    id         TEXT NOT NULL,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    system     TEXT NOT NULL CHECK (system IN ('op1', 'op2')),
    name       TEXT NOT NULL,
    data       TEXT NOT NULL,
    rev        INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (user_id, id)
  );

  -- Tentativas de login e cadastro (rate-limit.ts). A chave é um código, sem IP nem e-mail legível.
  CREATE TABLE IF NOT EXISTS attempts (
    key      TEXT PRIMARY KEY,
    tries    INTEGER NOT NULL,
    reset_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS rolls (
    id          TEXT PRIMARY KEY,
    campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    user_id     TEXT NOT NULL,
    user_name   TEXT NOT NULL,
    label       TEXT NOT NULL,
    secret      INTEGER NOT NULL DEFAULT 0,
    detail      TEXT NOT NULL,
    created_at  TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_rolls_campaign ON rolls(campaign_id, created_at);

  -- Chat da mesa. Separado das rolagens para a conversa não expulsá-las do histórico.
  CREATE TABLE IF NOT EXISTS messages (
    id          TEXT PRIMARY KEY,
    campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    user_id     TEXT NOT NULL,
    user_name   TEXT NOT NULL,
    text        TEXT NOT NULL,
    created_at  TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_messages_campaign ON messages(campaign_id, created_at);
`;

/** Colunas criadas depois da primeira versão: [tabela, coluna, definição]. */
export const ADDED_COLUMNS = [
  ['campaigns', 'system', "system TEXT NOT NULL DEFAULT 'op1'"],
  ['campaigns', 'determination', 'determination INTEGER NOT NULL DEFAULT 0'],
  ['campaigns', 'players_move_own_only', 'players_move_own_only INTEGER NOT NULL DEFAULT 1'],
  ['tokens', 'sheet_id', 'sheet_id TEXT REFERENCES sheets(id) ON DELETE SET NULL'],
] as const;

/** Só no Postgres: no PC as imagens ficam em disco e há um processo só. */
export const POSTGRES_ONLY = `
  CREATE TABLE IF NOT EXISTS files (
    campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    name        TEXT NOT NULL,
    type        TEXT NOT NULL,
    size        INTEGER NOT NULL,
    bytes       BYTEA NOT NULL,
    created_at  TEXT NOT NULL,
    PRIMARY KEY (campaign_id, name)
  );

  -- Avisos entre servidores grandes demais para o NOTIFY (limite de 8 kB); vivem poucos minutos.
  CREATE TABLE IF NOT EXISTS bus_messages (
    id         TEXT PRIMARY KEY,
    payload    TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
`;
