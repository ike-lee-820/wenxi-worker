// 凭据加密与会话令牌：AES-GCM + SHA-256，全部走 WebCrypto
const enc = new TextEncoder();
const dec = new TextDecoder();

function toB64(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}
function fromB64(s) {
  const bin = atob(s);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export function constantEq(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  let d = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}

export async function sha256Hex(s) {
  const buf = await crypto.subtle.digest('SHA-256', enc.encode(s));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function randomToken() {
  const b = crypto.getRandomValues(new Uint8Array(32));
  return toB64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function aesKey(env) {
  const material = `${env.ACCESS_PASSWORD || 'liyikui917'}|${env.COOKIE_SECRET || ''}|wenxi-worker/v2`;
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(material));
  return crypto.subtle.importKey('raw', digest, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

// 网盘 Cookie / Token 落 D1 前加密，避免数据库泄露即等于账号泄露
export async function seal(obj, env) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await aesKey(env);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj ?? {}))));
  const all = new Uint8Array(iv.length + ct.length);
  all.set(iv, 0); all.set(ct, iv.length);
  return 'enc:v1:' + toB64(all);
}

export async function open(payload, env) {
  if (!payload) return {};
  if (!String(payload).startsWith('enc:v1:')) {
    try { return JSON.parse(payload); } catch { return {}; } // 兼容手工写入的明文配置
  }
  try {
    const all = fromB64(String(payload).slice(7));
    const iv = all.slice(0, 12), ct = all.slice(12);
    const key = await aesKey(env);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
    return JSON.parse(dec.decode(pt));
  } catch { return {}; }
}
