import { credsToHeaders } from '../util.js';

// 已经是真实直链：注入 D1 账号登录态后透传，补上统一 Range 支持
export async function resolve({ url, account }) {
  let filename = 'file';
  try { filename = decodeURIComponent(new URL(url).pathname.split('/').pop() || 'file'); } catch { /* 保持默认 */ }
  return {
    url,
    filename,
    headers: credsToHeaders(account),
    note: '按直链透传；若返回的是分享页 HTML，请显式指定解析模式或配置桥接后端',
  };
}
