import { ResolveError } from './types.js';

// 已经是真实直链：补一层统一鉴权与 Range 支持后透传
export async function resolve({ url }) {
  let filename = 'file';
  try { filename = decodeURIComponent(new URL(url).pathname.split('/').pop() || 'file'); } catch { /* 保持默认 */ }
  return {
    url,
    filename,
    note: '按直链透传；若返回的是分享页 HTML，请显式指定 provider 或配置 GOPEED_BRIDGE_URL',
  };
}
