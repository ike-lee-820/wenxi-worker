import { ResolveError } from './types.js';

// 对接自建 wenxi / Gopeed 解析后端。
// 需要账号 Cookie、客户端签名或特定权益的网盘都走这里，Workers 只做鉴权 + 实时转发。
//
// 约定：POST GOPEED_BRIDGE_URL
//   body: { url, pwd, provider }
//   head: X-Bridge-Key: <BRIDGE_KEY>（可选）
//   resp: { url, headers?, filename?, note? }
export async function resolve({ url, pwd, env, provider }) {
  const endpoint = env.GOPEED_BRIDGE_URL;
  if (!endpoint) {
    throw new ResolveError('未配置自建解析后端', '在 Worker 环境变量中设置 GOPEED_BRIDGE_URL，对接 wenxi / Gopeed 解析服务');
  }

  const headers = { 'content-type': 'application/json' };
  if (env.BRIDGE_KEY) headers['x-bridge-key'] = env.BRIDGE_KEY;

  const r = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({ url, pwd: pwd || '', provider: provider || 'auto' }),
  }).catch(() => null);
  if (!r) throw new ResolveError('解析后端不可达', '检查 GOPEED_BRIDGE_URL 与后端 CORS / 网络');
  if (!r.ok) throw new ResolveError(`解析后端返回 HTTP ${r.status}`);

  const data = await r.json().catch(() => null);
  if (!data || !data.url) throw new ResolveError('解析后端未返回文件直链', '后端应返回 { url, headers?, filename?, note? }');

  return {
    url: data.url,
    headers: data.headers || {},
    filename: data.filename,
    note: data.note || 'via wenxi / Gopeed bridge',
  };
}
