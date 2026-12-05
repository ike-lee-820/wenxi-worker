// 通用工具：编码、SSRF 校验、请求/响应头清洗、账号凭据注入、HIG 错误页
export const VERSION = '2.0.0';

export function b64urlEncode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function b64urlDecode(s) {
  const pad = s.length % 4 === 0 ? '' : '='.repeat(4 - (s.length % 4));
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + pad);
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
export function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data, null, 2), {
    status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra },
  });
}

// D1 中解密出的网盘登录信息 -> 请求头。绝不回显到响应里。
export function credsToHeaders(account) {
  const c = account?.credentials || {};
  const h = {};
  if (c.cookie) h.cookie = c.cookie;
  if (c.token) h.authorization = /^(Bearer|token)\s/i.test(c.token) ? c.token : 'Bearer ' + c.token;
  if (c.headers && typeof c.headers === 'object') Object.assign(h, c.headers);
  return h;
}

const HOP = new Set([
  'connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization',
  'te', 'trailer', 'transfer-encoding', 'upgrade', 'content-encoding',
  'content-length', 'host', 'cf-ray', 'cf-ipcountry', 'cf-connecting-ip',
  'x-forwarded-for', 'x-forwarded-proto', 'x-real-ip',
]);
const REQ_ALLOW = new Set([
  'user-agent', 'referer', 'cookie', 'authorization', 'range', 'accept',
  'accept-language', 'accept-encoding', 'if-range', 'if-none-match', 'if-modified-since',
]);
const UA = 'Mozilla/5.0 (compatible; WenxiWorker/2.0; +https://github.com/z7786/wenxi)';

export function cleanUpstreamHeaders(providerHeaders = {}, incoming = {}) {
  const out = new Headers();
  for (const [k, v] of Object.entries(incoming)) {
    const lk = k.toLowerCase();
    if (REQ_ALLOW.has(lk) && !HOP.has(lk) && v) out.set(k, v);
  }
  for (const [k, v] of Object.entries(providerHeaders)) {
    if (!HOP.has(k.toLowerCase()) && v) out.set(k, v);
  }
  if (!out.has('user-agent')) out.set('user-agent', UA);
  if (!out.has('accept')) out.set('accept', '*/*');
  return out;
}

function asciiName(s) {
  return String(s).replace(/[\r\n"\\]/g, '_').replace(/[^\x20-\x7e]/g, '_').slice(0, 120) || 'file';
}
export function downstreamHeaders(upstream, filename, { download, provider, resolvedAt, note }) {
  const h = new Headers();
  for (const k of ['content-type', 'content-range', 'accept-ranges', 'etag', 'last-modified']) {
    const v = upstream.headers.get(k);
    if (v) h.set(k, v);
  }
  if (!h.has('content-type')) h.set('content-type', 'application/octet-stream');
  if (filename) h.set('content-disposition', `${download ? 'attachment' : 'inline'}; filename="${asciiName(filename)}"; filename*=UTF-8''${encodeURIComponent(filename)}`);
  h.set('cache-control', 'private, no-store, max-age=0');
  h.set('x-content-type-options', 'nosniff');
  h.set('x-wenxi-provider', provider);
  h.set('x-wenxi-resolved-at', resolvedAt);
  if (note) h.set('x-wenxi-note', encodeURIComponent(note).slice(0, 180));
  return h;
}

const BLOCKED = [
  /^localhost$/, /^127\./, /^10\./, /^192\.168\./, /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[01])\./, /^0\./, /^::1$/, /^f[cd][0-9a-f]{2}:/i,
  /^fe80:/i, /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./,
  /metadata\.google\.internal$/i, /\.internal$/i, /\.local$/i,
];
export function assertPublicUrl(raw, selfHost) {
  let u;
  try { u = new URL(raw); } catch { throw new Error('链接格式不合法'); }
  if (!['http:', 'https:'].includes(u.protocol)) throw new Error('仅支持 http / https 链接');
  if (u.port && !['80', '443'].includes(u.port)) throw new Error('不支持自定义端口');
  const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (h === String(selfHost).toLowerCase()) throw new Error('链接不能指向 Worker 自身');
  if (BLOCKED.some((r) => r.test(h))) throw new Error('禁止访问内网 / 保留地址');
  return u;
}

const ERR_CSS = `
:root{color-scheme:light dark;--bg:#F2F2F7;--card:#fff;--label:#000;--sec:rgba(60,60,67,.6);--sep:rgba(60,60,67,.2);--blue:#007AFF;--red:#FF3B30}
@media(prefers-color-scheme:dark){:root{--bg:#000;--card:#1C1C1E;--label:#fff;--sec:rgba(235,235,245,.6);--sep:rgba(84,84,88,.6);--blue:#0A84FF;--red:#FF453A}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--label);font:15px/1.5 -apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC",sans-serif}
.wrap{max-width:560px;margin:0 auto;padding:64px 20px}h1{font-size:28px;letter-spacing:-.6px;margin:0 0 20px}
.list{background:var(--card);border-radius:12px;padding:16px;box-shadow:0 1px 10px rgba(0,0,0,.06)}
.err{color:var(--red);font-weight:600;margin:0 0 8px}p{color:var(--sec);font-size:13px;margin:8px 0 0}a{color:var(--blue);text-decoration:none}
`;
export function page(title, inner, status = 200, extra = {}) {
  const html = '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>' + esc(title) + ' · 文析</title><style>' + ERR_CSS + '</style></head><body><div class="wrap"><h1>' + esc(title) + '</h1><div class="list">' + inner + '</div></div></body></html>';
  return new Response(html, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', ...extra } });
}
