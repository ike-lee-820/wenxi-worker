// 访问密码校验 + HMAC 登录 Cookie
import { page, esc } from './util.js';

const COOKIE_NAME = 'wx_auth';
const COOKIE_MSG = 'wenxi-worker|v1';
const COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

function password(env) {
  return env.ACCESS_PASSWORD || 'liyikui917';
}

function constantEq(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  let diff = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

async function hmacHex(env, msg) {
  const key = env.COOKIE_SECRET || password(env);
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(msg)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function cookieValue(env) {
  return 'v1.' + (await hmacHex(env, COOKIE_MSG));
}

export async function isAuthed(request, url, env) {
  const p = password(env);
  const keys = [url.searchParams.get('k'), request.headers.get('x-access-key')];
  const auth = request.headers.get('authorization');
  if (auth && auth.startsWith('Bearer ')) keys.push(auth.slice(7));
  if (keys.some((k) => k && constantEq(k, p))) return true;

  const m = (request.headers.get('cookie') || '').match(/(?:^|;\s*)wx_auth=([^;]+)/);
  if (m) {
    try {
      if (constantEq(decodeURIComponent(m[1]), await cookieValue(env))) return true;
    } catch { /* 忽略畸形 Cookie */ }
  }
  return false;
}

export function loginPage(next, err = '') {
  const safeNext = /^\/(?!\/)/.test(next) ? next : '/';
  return page('需要登录', `
    <p class="sub">这条永久直链受访问密码保护。登录后浏览器会记住 30 天，之后直链可以不再带 <code>?k=</code>。</p>
    ${err ? `<p class="err">${esc(err)}</p>` : ''}
    <form method="post" action="/login">
      <input type="hidden" name="next" value="${esc(safeNext)}">
      <label for="key">访问密码</label>
      <input id="key" name="key" type="password" placeholder="请输入访问密码" required autocomplete="current-password">
      <button type="submit">登录并继续解析</button>
    </form>
    <p class="tip">也可以在直链上直接加 <code>&amp;k=你的密码</code>，适合放进下载器 / 播放器。</p>
  `, 401);
}

export async function handleLogin(request, url, env) {
  if (request.method === 'GET') return loginPage(url.searchParams.get('next') || '/');

  let key = '';
  let next = '/';
  const ct = request.headers.get('content-type') || '';
  if (ct.includes('application/json')) {
    const b = await request.json().catch(() => ({}));
    key = String(b.key || '');
    next = String(b.next || '/');
  } else {
    const f = await request.formData().catch(() => null);
    if (!f) return loginPage('/', '请求格式不正确');
    key = String(f.get('key') || '');
    next = String(f.get('next') || '/');
  }

  if (!constantEq(key, password(env))) return loginPage(next, '密码不正确，请重试');
  if (!/^\/(?!\/)/.test(next)) next = '/';

  const headers = new Headers({
    location: next,
    'set-cookie': `${COOKIE_NAME}=${encodeURIComponent(await cookieValue(env))}; Path=/; Max-Age=${COOKIE_MAX_AGE}; HttpOnly; Secure; SameSite=Lax`,
    'cache-control': 'no-store',
  });
  return new Response(null, { status: 302, headers });
}
