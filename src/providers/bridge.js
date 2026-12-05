import { ResolveError } from './types.js';
import { assertPublicUrl, credsToHeaders } from '../util.js';

// 对接自建 wenxi / Gopeed 解析与文件管理后端。
// 需要账号 Cookie、客户端签名或特定权益的网盘都走这里，Workers 只做实时转发。
//
// 约定：POST {GOPEED_BRIDGE_URL}/parse
//   body: { url, pwd, provider, account: { id, label, config, credentials } }
//   head: X-Bridge-Key
//   resp: { url, headers?, filename?, note? }
export async function resolve({ url, pwd, env, provider, account, selfHost, originProvider }) {
  const base = env.GOPEED_BRIDGE_URL || account?.baseUrl;
  if (!base) {
    throw new ResolveError('未配置自建解析后端', '配置 GOPEED_BRIDGE_URL，或在主界面账号的「入口 / API 地址」填写 wenxi / Gopeed 后端');
  }
  const endpoint = base.replace(/\/$/, '') + '/parse';
  assertPublicUrl(endpoint, selfHost);

  const headers = { 'content-type': 'application/json' };
  if (env.BRIDGE_KEY) headers['x-bridge-key'] = env.BRIDGE_KEY;
  Object.assign(headers, credsToHeaders(account));

  const r = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      url, pwd: pwd || '', provider: originProvider || provider || 'auto',
      account: account ? { id: account.id, label: account.label, provider: account.provider, config: account.config, credentials: account.credentials } : null,
    }),
  }).catch(() => null);
  if (!r) throw new ResolveError('解析后端不可达', '检查后端地址与网络');
  if (!r.ok) throw new ResolveError('解析后端返回 HTTP ' + r.status);

  const data = await r.json().catch(() => null);
  if (!data || !data.url) throw new ResolveError('解析后端未返回文件直链', '后端应返回 { url, headers?, filename?, note? }');

  return {
    url: data.url,
    headers: { ...(data.headers || {}), ...credsToHeaders(account) },
    filename: data.filename,
    note: data.note || 'via wenxi / Gopeed bridge',
  };
}
