// D1 数据层：网盘登录信息、会话、收藏、直链记录
import { seal, open, sha256Hex, randomToken } from './crypto.js';

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, provider TEXT NOT NULL, label TEXT NOT NULL, base_url TEXT, credentials TEXT NOT NULL DEFAULT '', config TEXT NOT NULL DEFAULT '{}', active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_accounts_provider ON accounts(provider)`,
  `CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, created_at TEXT NOT NULL, expires_at TEXT NOT NULL, last_seen_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS favorites (id TEXT PRIMARY KEY, account_id TEXT, label TEXT NOT NULL, path TEXT, url TEXT, pwd TEXT, provider TEXT, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS links (id TEXT PRIMARY KEY, label TEXT NOT NULL, target TEXT NOT NULL, pwd TEXT, account_id TEXT, provider TEXT, mode TEXT NOT NULL DEFAULT 'proxy', created_at TEXT NOT NULL)`,
];

let schemaReady = false;
export async function ensureSchema(env) {
  if (schemaReady || !env.DB) return;
  for (const sql of SCHEMA) await env.DB.prepare(sql).run();
  schemaReady = true;
}

const now = () => new Date().toISOString();
const newId = () => crypto.randomUUID();

/* ---------------- 会话 ---------------- */
export async function createSession(env, days = 30) {
  await ensureSchema(env);
  const token = randomToken();
  const hash = await sha256Hex(token);
  const created = now();
  const exp = new Date(Date.now() + days * 864e5).toISOString();
  await env.DB.prepare('INSERT INTO sessions (token_hash, created_at, expires_at, last_seen_at) VALUES (?, ?, ?, ?)')
    .bind(hash, created, exp, created).run();
  return token;
}

export async function sessionValid(env, token) {
  if (!token) return false;
  await ensureSchema(env);
  const hash = await sha256Hex(token);
  const row = await env.DB.prepare('SELECT expires_at FROM sessions WHERE token_hash = ?').bind(hash).first();
  if (!row) return false;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(hash).run();
    return false;
  }
  await env.DB.prepare('UPDATE sessions SET last_seen_at = ? WHERE token_hash = ?').bind(now(), hash).run();
  return true;
}

export async function dropSession(env, token) {
  if (!token) return;
  await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256Hex(token)).run();
}

/* ---------------- 网盘账号（登录信息） ---------------- */
function mask(v) {
  const s = String(v || '');
  if (!s) return '';
  return s.length <= 4 ? '****' : '****' + s.slice(-4);
}

export async function listAccounts(env, { includeCredentials = false } = {}) {
  await ensureSchema(env);
  const r = await env.DB.prepare('SELECT * FROM accounts ORDER BY active DESC, created_at ASC').all();
  const out = [];
  for (const row of r.results || []) {
    let cfg = {}, creds = {};
    try { cfg = JSON.parse(row.config || '{}'); } catch { /* 保持默认 */ }
    if (includeCredentials) creds = await open(row.credentials, env);
    else creds = Object.fromEntries(Object.entries(await open(row.credentials, env)).map(([k, v]) => [k, mask(typeof v === 'string' ? v : JSON.stringify(v))]));
    out.push({
      id: row.id, provider: row.provider, label: row.label, baseUrl: row.base_url,
      active: !!row.active, config: cfg, credentials: creds,
      createdAt: row.created_at, updatedAt: row.updated_at,
    });
  }
  return out;
}

export async function getAccount(env, id) {
  await ensureSchema(env);
  const row = await env.DB.prepare('SELECT * FROM accounts WHERE id = ?').bind(id).first();
  if (!row) return null;
  return {
    id: row.id, provider: row.provider, label: row.label, baseUrl: row.base_url,
    active: !!row.active,
    config: (() => { try { return JSON.parse(row.config || '{}'); } catch { return {}; } })(),
    credentials: await open(row.credentials, env),
  };
}

// 按网盘标识挑一个启用账号，支持「切换多个账号」
export async function pickAccount(env, provider, explicitId) {
  await ensureSchema(env);
  if (explicitId) return getAccount(env, explicitId);
  if (!provider) return null;
  const row = await env.DB.prepare('SELECT id FROM accounts WHERE provider = ? AND active = 1 ORDER BY created_at ASC LIMIT 1')
    .bind(provider).first();
  return row ? getAccount(env, row.id) : null;
}

export async function saveAccount(env, input) {
  await ensureSchema(env);
  const id = input.id || newId();
  const t = now();
  const creds = await seal(input.credentials || {}, env);
  const cfg = JSON.stringify(input.config || {});
  const existing = input.id ? await env.DB.prepare('SELECT id FROM accounts WHERE id = ?').bind(id).first() : null;
  if (existing) {
    await env.DB.prepare('UPDATE accounts SET provider=?, label=?, base_url=?, credentials=?, config=?, active=?, updated_at=? WHERE id=?')
      .bind(input.provider, input.label, input.baseUrl || '', creds, cfg, input.active === false ? 0 : 1, t, id).run();
  } else {
    await env.DB.prepare('INSERT INTO accounts (id, provider, label, base_url, credentials, config, active, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)')
      .bind(id, input.provider, input.label, input.baseUrl || '', creds, cfg, input.active === false ? 0 : 1, t, t).run();
  }
  return id;
}

export async function deleteAccount(env, id) {
  await env.DB.prepare('DELETE FROM accounts WHERE id = ?').bind(id).run();
}

/* ---------------- 收藏 ---------------- */
export async function listFavorites(env) {
  await ensureSchema(env);
  const r = await env.DB.prepare('SELECT * FROM favorites ORDER BY created_at DESC').all();
  return r.results || [];
}
export async function addFavorite(env, f) {
  await ensureSchema(env);
  const id = newId();
  await env.DB.prepare('INSERT INTO favorites (id, account_id, label, path, url, pwd, provider, created_at) VALUES (?,?,?,?,?,?,?,?)')
    .bind(id, f.accountId || null, f.label, f.path || null, f.url || null, f.pwd || null, f.provider || null, now()).run();
  return id;
}
export async function deleteFavorite(env, id) {
  await env.DB.prepare('DELETE FROM favorites WHERE id = ?').bind(id).run();
}

/* ---------------- 永久直链记录 ---------------- */
export async function listLinks(env) {
  await ensureSchema(env);
  const r = await env.DB.prepare('SELECT * FROM links ORDER BY created_at DESC').all();
  return r.results || [];
}
export async function addLink(env, l) {
  await ensureSchema(env);
  const id = newId();
  await env.DB.prepare('INSERT INTO links (id, label, target, pwd, account_id, provider, mode, created_at) VALUES (?,?,?,?,?,?,?,?)')
    .bind(id, l.label, l.target, l.pwd || null, l.accountId || null, l.provider || null, l.mode || 'proxy', now()).run();
  return id;
}
export async function deleteLink(env, id) {
  await env.DB.prepare('DELETE FROM links WHERE id = ?').bind(id).run();
}
