import { ResolveError } from './types.js';
import { credsToHeaders } from '../util.js';
import * as bridge from './bridge.js';

// 蓝奏云公开分享 —— 实验性适配器。
// 官方接口与页面模板经常变动，Workers 出口 IP 也可能被拦；
// 生产环境建议配置 GOPEED_BRIDGE_URL，把这一步交给自建 wenxi / Gopeed 后端。
export async function resolve({ url, pwd, env, provider, account }) {
  const injected = credsToHeaders(account);
  if (env.GOPEED_BRIDGE_URL || account?.baseUrl) {
    return bridge.resolve({ url, pwd, env, provider: provider || 'lanzou', account });
  }

  let u;
  try { u = new URL(url); } catch { throw new ResolveError('蓝奏云链接不合法'); }
  const origin = u.origin;

  const r = await fetch(u.toString(), {
    headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', ...injected },
    redirect: 'follow',
  }).catch(() => null);
  if (!r || !r.ok) throw new ResolveError('分享页拉取失败', '接口变动或出口被拦时请配置桥接后端');

  const html = await r.text();
  const pick = (re) => { const m = html.match(re); return m ? m[1] : null; };
  const file = pick(/['"]?file['"]?\s*[:=]\s*['"]([a-zA-Z0-9]+)['"]/i)
    || pick(/id=['"]file['"][^>]*value=['"]([a-zA-Z0-9]+)['"]/i);
  if (!file) throw new ResolveError('未从分享页解析出文件标识', '页面模板可能已变更，请改用桥接后端或新增适配器');

  const body = new URLSearchParams({ action: 'downprocess', file, kp: pwd || '' });
  const j = await fetch(origin + '/ajaxm.php', {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      'referer': u.toString(),
      'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      'x-requested-with': 'XMLHttpRequest',
      ...injected,
    },
    body,
  }).then((x) => x.json()).catch(() => null);

  if (!j || String(j.zt) !== '1' || !j.dom) {
    throw new ResolveError('解析接口未返回有效直链', '需要提取码 / 登录态时，请在主界面保存账号凭据或配置桥接后端');
  }

  return {
    url: j.url ? j.dom + '/file/' + j.url : j.dom,
    filename: typeof j.inf === 'string' ? j.inf : 'file',
    headers: { referer: origin + '/', ...injected },
    note: '实验性解析，蓝奏云接口随官方调整可能失效',
  };
}
