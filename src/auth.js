// 管理端登录：只有主界面管理需要密码，会话落 D1
import { constantEq } from './crypto.js';
import { createSession, sessionValid, dropSession } from './db.js';
import { loginPage } from './ui.js';
import { json } from './util.js';

export const ADMIN_COOKIE = 'wx_admin';
const MAX_AGE = 60 * 60 * 24 * 30;

function password(env) { return env.ACCESS_PASSWORD || 'liyikui917'; }
function cookieToken(request) {
  const m = (request.headers.get('cookie') || '').match(/(?:^|;\s*)wx_admin=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : '';
}

export async function adminAuthed(request, env) {
  return sessionValid(env, cookieToken(request));
}

// 主界面及其管理接口使用；直链解析相关路由不调用它
export async function requireAdmin(request, url, env, asJson = false) {
  if (await adminAuthed(request, env)) return null;
  if (asJson) return json({ ok: false, error: 'unauthorized', login: '/' }, 401);
  return loginPage(url.pathname + url.search);
}

export async function handleAdminLogin(request, env) {
  let key = '';
  const ct = request.headers.get('content-type') || '';
  if (ct.includes('application/json')) {
    const b = await request.json().catch(() => ({}));
    key = String(b.key || '');
  } else {
    const f = await request.formData().catch(() => null);
    key = String(f?.get('key') || '');
  }
  if (!constantEq(key, password(env))) {
    return loginPage('/', '密码不正确，请重试');
  }
  const token = await createSession(env);
  return json({ ok: true }, 200, {
    'set-cookie': `${ADMIN_COOKIE}=${encodeURIComponent(token)}; Path=/; Max-Age=${MAX_AGE}; HttpOnly; Secure; SameSite=Lax`,
  });
}

export async function handleAdminLogout(request, env) {
  await dropSession(env, cookieToken(request));
  return json({ ok: true }, 200, {
    'set-cookie': `${ADMIN_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`,
  });
}
