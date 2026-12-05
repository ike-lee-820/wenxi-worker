-- 文析 · Worker  D1 初始结构
-- 应用：npx wrangler d1 migrations apply wenxi-worker --remote
-- 本地：npx wrangler d1 migrations apply wenxi-worker --local

-- 网盘登录信息。对齐 wenxi 客户端：多账号、自定义名称、保留配置、排序与隐藏。
CREATE TABLE IF NOT EXISTS accounts (
  id           TEXT PRIMARY KEY,
  provider     TEXT NOT NULL,              -- github / bridge / 任意网盘标识
  label        TEXT NOT NULL,              -- 自定义名称
  base_url     TEXT,                       -- 网盘入口 / API 端点
  credentials  TEXT NOT NULL DEFAULT '',   -- AES-GCM 密文：cookie / token / headers / pwd
  config       TEXT NOT NULL DEFAULT '{}', -- 保留配置：sort_order / hidden / root_path / ...
  active       INTEGER NOT NULL DEFAULT 1, -- 切换多个账号
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_accounts_provider ON accounts(provider);
CREATE INDEX IF NOT EXISTS idx_accounts_active ON accounts(active);

-- 管理端登录会话（登录信息同样落在 D1，不依赖 Worker 内存）
CREATE TABLE IF NOT EXISTS sessions (
  token_hash   TEXT PRIMARY KEY,
  created_at   TEXT NOT NULL,
  expires_at   TEXT NOT NULL,
  last_seen_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_exp ON sessions(expires_at);

-- 收藏常用文件和分享（wenxi 的收藏能力）
CREATE TABLE IF NOT EXISTS favorites (
  id         TEXT PRIMARY KEY,
  account_id TEXT,
  label      TEXT NOT NULL,
  path       TEXT,
  url        TEXT,
  pwd        TEXT,
  provider   TEXT,
  created_at TEXT NOT NULL
);

-- 已生成的永久直链记录，便于主界面统一管理
CREATE TABLE IF NOT EXISTS links (
  id         TEXT PRIMARY KEY,
  label      TEXT NOT NULL,
  target     TEXT NOT NULL,
  pwd        TEXT,
  account_id TEXT,
  provider   TEXT,
  mode       TEXT NOT NULL DEFAULT 'proxy',
  created_at TEXT NOT NULL
);
