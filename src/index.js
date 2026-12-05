// 文析 · Worker —— Cloudflare Workers 入口
// 鉴权边界：只有主界面管理（/ 与 /api/admin/*）需要密码；其余路由一律开放。
import {
  VERSION, json, page, esc, b64urlDecode,
  assertPublicUrl, cleanUpstreamHeaders, downstreamHeaders, credsToHeaders,
} from './util.js';
import { adminAuthed, requireAdmin, handleAdminLogin, handleAdminLogout } from './auth.js';
import { adminPage } from './ui.js';
import {
  ensureSchema, listAccounts, getAccount, pickAccount, saveAccount, deleteAccount,
  listFavorites, addFavorite, deleteFavorite, listLinks, addLink, deleteLink,
} from './db.js';
import { detect, resolve, PROVIDERS } from './registry.js';
import { fsCall } from './fs.js';
import { ResolveError } from './providers/types.js';

function publicOrThrow(raw, selfHost) {
  try { return assertPublicUrl(raw, selfHost); }
  catch (e) { throw new ResolveError(e.message, '请确认链接合法且指向公网地址'); }
}

function noDb() {
  return page('D1 未就绪',
    '<p class="err">尚未绑定 D1 数据库。</p><p>执行 npx wrangler d1 create wenxi-worker，把 database_id 填入 wrangler.toml，再运行 npx wrangler d1 migrations apply wenxi-worker --remote。</p>',
    503);
}

/* ---------------- 解析核心（全部免密码） ---------------- */
async function parseCore(request, url, env) {
  const selfHost = new URL(request.url).hostname;
  const raw = url.searchParams.get('u');
  const plain = url.searchParams.get('url');
  let share;
  if (raw) {
    try { share = b64urlDecode(raw); }
    catch { throw new ResolveError('u 参数不是合法的 base64url', '用主界面的直链生成器重新生成'); }
  } else if (plain) {
    share = plain;
  } else {
    throw new ResolveError('缺少 u（或 url）参数');
  }
  publicOrThrow(share, selfHost);

  const pwd = url.searchParams.get('p') || '';
  const accountId = url.searchParams.get('account') || '';
  const explicit = url.searchParams.get('provider') || env.DEFAULT_PROVIDER || 'auto';
  let provider = detect(share, explicit, env);
  let account = await pickAccount(env, accountId ? null : provider, accountId || null);

  // 账号里可以登记任意网盘标识；非内置标识统一交给桥接后端
  const builtin = new Set(['github', 'direct', 'bridge', 'lanzou']);
  if (account && accountId && !builtin.has(account.provider) && provider === 'direct') provider = 'bridge';

  const resolved = await resolve(provider, {
    url: share, pwd, env, request, provider, account, selfHost,
    originProvider: account?.provider,
  });
  publicOrThrow(resolved.url, selfHost);

  return {
    provider, account, resolved,
    filename: url.searchParams.get('f') || resolved.filename || '',
    mode: url.searchParams.get('mode') || env.DEFAULT_MODE || 'proxy',
    download: url.searchParams.get('download') === '1',
  };
}

async function apiParse(request, url, env) {
  const c = await parseCore(request, url, env);
  return json({
    ok: true, version: VERSION, provider: c.provider,
    account: c.account ? { id: c.account.id, label: c.account.label } : null,
    realUrl: c.resolved.url, filename: c.filename, mode: c.mode,
    note: c.resolved.note || '', resolvedAt: new Date().toISOString(),
  });
}

async function directLink(request, url, env) {
  const c = await parseCore(request, url, env);
  const resolvedAt = new Date().toISOString();

  if (c.mode === 'redirect') {
    const h = new Headers({
      location: c.resolved.url, 'cache-control': 'private, no-store',
      'x-wenxi-provider': c.provider, 'x-wenxi-resolved-at': resolvedAt,
    });
    if (c.resolved.note) h.set('x-wenxi-note', encodeURIComponent(c.resolved.note).slice(0, 180));
    return new Response(null, { status: 302, headers: h });
  }

  const incoming = {};
  for (const k of ['range', 'if-range', 'if-none-match', 'if-modified-since', 'accept', 'accept-language']) {
    const v = request.headers.get(k);
    if (v) incoming[k] = v;
  }
  const upstreamHeaders = cleanUpstreamHeaders(c.resolved.headers || credsToHeaders(c.account), incoming);
  const upstream = await fetch(c.resolved.url, {
    method: 'GET', headers: upstreamHeaders, redirect: 'follow',
  }).catch(() => null);
  if (!upstream) throw new ResolveError('回源请求失败', '上游直链可能已过期，重新访问本永久直链会再次解析');
  if (!upstream.ok && upstream.status !== 206) {
    return page('上游返回错误',
      '<p class="err">上游 HTTP ' + upstream.status + '</p><p>' + esc(c.resolved.note || '直链可能已过期，重新访问本永久直链会触发再次解析。') + '</p><p><a href="/">返回主界面</a></p>',
      502);
  }
  const headers = downstreamHeaders(upstream, c.filename, {
    download: c.download, provider: c.provider, resolvedAt, note: c.resolved.note,
  });
  return new Response(upstream.body, { status: upstream.status, headers });
}

/* ---------------- 文件管理（只读免密码；写操作沿用主界面会话） ---------------- */
const READ_OPS = new Set(['list', 'search', 'stat']);
async function handleFs(request, url, env) {
  const isPost = request.method === 'POST';
  const body = isPost ? await request.json().catch(() => ({})) : {};
  const op = (isPost ? body.op : url.searchParams.get('op')) || 'list';
  const accountId = isPost ? (body.account || '') : (url.searchParams.get('account') || '');
  const account = accountId ? await getAccount(env, accountId) : null;

  if (isPost && !READ_OPS.has(op) && env.REQUIRE_SESSION_FOR_WRITES !== '0') {
    const denied = await requireAdmin(request, url, env, true);
    if (denied) return denied;
  }

  const ctx = {
    op, env, account, provider: (isPost ? body.provider : url.searchParams.get('provider')) || account?.provider,
    path: isPost ? (body.path || '/') : (url.searchParams.get('path') || '/'),
    q: isPost ? (body.q || '') : (url.searchParams.get('q') || ''),
    to: body.to || '', content: body.content || '', pwd: body.pwd || '',
    selfHost: new URL(request.url).hostname,
  };
  if (!READ_OPS.has(op) && isPost) ctx.op = op;

  const out = await fsCall(op, ctx);
  // 只回元信息，绝不回显 Cookie / Token
  return json({ ok: true, op, path: ctx.path, items: out.items || [], note: out.note || '', provider: ctx.provider || '' });
}

/* ---------------- 管理接口 ---------------- */
async function adminApi(request, url, env) {
  const denied = await requireAdmin(request, url, env, true);
  if (denied) return denied;
  const p = url.pathname;
  const method = request.method;
  const body = method === 'POST' || method === 'PATCH' ? await request.json().catch(() => ({})) : {};

  if (p === '/api/admin/accounts' && method === 'GET') return json({ ok: true, items: await listAccounts(env) });
  if (p === '/api/admin/accounts' && method === 'POST') {
    let creds = body.credentials || {};
    if (body.id) {
      const old = await getAccount(env, body.id);
      if (old) creds = { ...(old.credentials || {}), ...creds }; // 留空表示保持原凭据
    }
    const id = await saveAccount(env, {
      id: body.id, provider: body.provider || 'bridge', label: body.label || '未命名账号',
      baseUrl: body.baseUrl, credentials: creds, config: body.config, active: body.active !== false,
    });
    return json({ ok: true, id });
  }
  if (p.startsWith('/api/admin/accounts/') && method === 'DELETE') {
    await deleteAccount(env, decodeURIComponent(p.split('/').pop()));
    return json({ ok: true });
  }
  if (p === '/api/admin/favorites' && method === 'GET') return json({ ok: true, items: await listFavorites(env) });
  if (p === '/api/admin/favorites' && method === 'POST') return json({ ok: true, id: await addFavorite(env, body) });
  if (p.startsWith('/api/admin/favorites/') && method === 'DELETE') {
    await deleteFavorite(env, decodeURIComponent(p.split('/').pop()));
    return json({ ok: true });
  }
  if (p === '/api/admin/links' && method === 'GET') return json({ ok: true, items: await listLinks(env) });
  if (p === '/api/admin/links' && method === 'POST') return json({ ok: true, id: await addLink(env, body) });
  if (p.startsWith('/api/admin/links/') && method === 'DELETE') {
    await deleteLink(env, decodeURIComponent(p.split('/').pop()));
    return json({ ok: true });
  }
  return json({ ok: false, error: 'not_found' }, 404);
}

/* ---------------- 路由 ---------------- */
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (!env.DB) return noDb();
      await ensureSchema(env);

      switch (url.pathname) {
        case '/': {
          const denied = await requireAdmin(request, url, env);
          return denied || adminPage(env);
        }
        case '/health':
          return json({ ok: true, version: VERSION, providers: Object.keys(PROVIDERS), bridge: !!env.GOPEED_BRIDGE_URL, writesNeedSession: env.REQUIRE_SESSION_FOR_WRITES !== '0' });
        case '/api/admin/login': return await handleAdminLogin(request, env);
        case '/api/admin/logout': return await handleAdminLogout(request, env);
        case '/api/parse': return await apiParse(request, url, env);
        case '/d': return await directLink(request, url, env);
        case '/api/fs': return await handleFs(request, url, env);
        default:
          if (url.pathname.startsWith('/api/admin/')) return await adminApi(request, url, env);
          return page('404', '<p class="err">没有这个页面。</p><p><a href="/">返回主界面</a></p>', 404);
      }
    } catch (e) {
      const isResolve = e instanceof ResolveError;
      const msg = e instanceof Error ? e.message : '内部错误';
      const hint = isResolve ? e.hint : '';
      if (url.pathname.startsWith('/api/') || url.pathname === '/d' && url.searchParams.get('format') === 'json') {
        return json({ ok: false, error: msg, hint }, isResolve ? 502 : 500);
      }
      return page('解析失败',
        '<p class="err">' + esc(msg) + '</p>' + (hint ? '<p>' + esc(hint) + '</p>' : '') +
        '<p><a href="/">返回主界面</a></p>', isResolve ? 502 : 500);
    }
  },
};
