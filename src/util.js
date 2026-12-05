// 通用工具：编码、SSRF 校验、请求/响应头清洗、HTML 页面
export const VERSION = '1.0.0';

export function b64urlEncode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function b64urlDecode(s) {
  const pad = s.length % 4 === 0 ? '' : '='.repeat(4 - (s.length % 4));
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + pad);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

export function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra },
  });
}

const HOP = new Set([
  'connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization',
  'te', 'trailer', 'transfer-encoding', 'upgrade', 'content-encoding',
  'content-length', 'host', 'cf-ray', 'cf-ipcountry', 'cf-connecting-ip',
  'x-forwarded-for', 'x-forwarded-proto', 'x-real-ip',
]);
const REQ_ALLOW = new Set([
  'user-agent', 'referer', 'cookie', 'authorization', 'range', 'accept',
  'accept-language', 'accept-encoding', 'if-range', 'if-none-match',
  'if-modified-since',
]);
const UA = 'Mozilla/5.0 (compatible; WenxiWorker/1.0; +https://github.com/z7786/wenxi)';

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
  if (filename) {
    h.set('content-disposition', `${download ? 'attachment' : 'inline'}; filename="${asciiName(filename)}"; filename*=UTF-8''${encodeURIComponent(filename)}`);
  }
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

const CSS = `
*{box-sizing:border-box}body{margin:0;background:#0f1220;color:#e8ecf6;font:15px/1.65 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif}
main{max-width:680px;margin:0 auto;padding:28px 20px 56px}h1{font-size:21px;margin:0 0 4px;letter-spacing:.5px}
h2{font-size:16px;margin:28px 0 8px;color:#a9b6d8}.sub{color:#9aa7c4;margin:10px 0 22px}
p{margin:10px 0}a{color:#7fb0ff}label{display:block;margin:14px 0 5px;color:#b9c4de;font-size:13px}
input,select{width:100%;padding:11px 12px;border-radius:10px;border:1px solid #2c3550;background:#171c30;color:#e8ecf6;font-size:15px}
input[type=checkbox]{width:auto;margin-right:8px}button{margin-top:18px;width:100%;padding:12px;border:0;border-radius:10px;background:#4d7cff;color:#fff;font-size:15px;font-weight:600}
pre{white-space:pre-wrap;word-break:break-all;background:#171c30;border:1px solid #2c3550;border-radius:10px;padding:12px;color:#9ee6b4;font-size:12px}
.err{color:#ff9b9b}.tip{color:#8b97b6;font-size:13px}ul{padding-left:20px;color:#b9c4de}.tag{display:inline-block;padding:1px 8px;border:1px solid #2c3550;border-radius:99px;font-size:12px;color:#9aa7c4}
`;

export function page(title, inner, status = 200, extra = {}) {
  const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${esc(title)} · 文析 Worker</title><style>${CSS}</style></head><body><main><h1>文析 · Worker <span class="tag">v${VERSION}</span></h1>${inner}</main></body></html>`;
  return new Response(html, {
    status,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', ...extra },
  });
}
