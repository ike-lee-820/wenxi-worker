// 文析 · Worker —— Cloudflare Workers 入口
import {
  VERSION, json, page, esc, b64urlEncode, b64urlDecode,
  assertPublicUrl, cleanUpstreamHeaders, downstreamHeaders,
} from './util.js';
import { isAuthed, loginPage, handleLogin } from './auth.js';
import { detect, resolve, PROVIDERS } from './registry.js';
import { ResolveError } from './providers/types.js';

function publicOrThrow(raw, selfHost) {
  try { return assertPublicUrl(raw, selfHost); }
  catch (e) { throw new ResolveError(e.message, '请确认链接合法且指向公网地址'); }
}

function home(url, env) {
  const opts = Object.entries(PROVIDERS)
    .map(([k, v]) => `<option value="${k}">${esc(v.label)}${v.experimental ? ' ⚠️' : ''}</option>`)
    .join('');
  const rows = Object.entries(PROVIDERS)
    .filter(([k]) => k !== 'auto')
    .map(([k, v]) => `<li><code>${k}</code> — ${esc(v.label)}${v.experimental ? '（实验）' : ''}</li>`)
    .join('');
  const L = [
    '<p class="sub">粘贴分享链接，生成一条<strong>永久直链</strong>。每次访问都由 Worker 当场解析，再把刚拿到的文件流式返回；上游直链会过期，所以这里不缓存。</p>',
    '<form id="gen">',
    '<label for="link">分享链接 / 文件直链</label>',
    '<input id="link" type="url" placeholder="https://..." required>',
    '<label for="pwd">提取码 / 口令（可空）</label>',
    '<input id="pwd" type="text" placeholder="例如 9x7k">',
    '<label for="key">访问密码（留空则打开时走登录页）</label>',
    '<input id="key" type="password" placeholder="留空更安全">',
    '<label for="provider">解析模式</label>',
    `<select id="provider">${opts}</select>`,
    '<label for="mode">返回方式</label>',
    '<select id="mode"><option value="proxy">proxy · Worker 流式返回文件（推荐）</option><option value="redirect">redirect · 302 跳真实直链</option></select>',
    '<label for="fname">下载文件名（可空，自动推断）</label>',
    '<input id="fname" type="text" placeholder="留空即可">',
    '<label><input id="dl" type="checkbox"> 强制附件下载（否则 inline 播放）</label>',
    '<button type="submit">生成永久直链</button>',
    '</form>',
    '<pre id="out">生成的链接会出现在这里…</pre>',
    '<p><a id="open" href="#" style="display:none">打开这条直链 →</a></p>',
    '<h2>已注册解析器</h2>',
    `<ul>${rows}</ul>`,
    '<p class="tip">需要账号 Cookie 的网盘请配置 <code>GOPEED_BRIDGE_URL</code> 对接自建 wenxi / Gopeed 后端。把密码写进 <code>?k=</code> 会留在浏览器历史，追求干净就留空用登录 Cookie。</p>',
    '<p class="tip"><a href="/health">/health</a> · <a href="/api/parse">/api/parse</a> · 默认凭证见 wrangler.toml，部署后请修改。</p>',
    '<script>',
    "var $ = function (id) { return document.getElementById(id); };",
    "var b64 = function (s) {",
    "  var bytes = new TextEncoder().encode(s), bin = '';",
    "  bytes.forEach(function (b) { bin += String.fromCharCode(b); });",
    "  return btoa(bin).split('+').join('-').split('/').join('_').split('=').join('');",
    '};',
    "$('gen').addEventListener('submit', function (e) {",
    '  e.preventDefault();',
    "  var q = ['u=' + b64($('link').value.trim())];",
    "  if ($('pwd').value) q.push('p=' + encodeURIComponent($('pwd').value));",
    "  if ($('key').value) q.push('k=' + encodeURIComponent($('key').value));",
    "  q.push('provider=' + encodeURIComponent($('provider').value));",
    "  q.push('mode=' + encodeURIComponent($('mode').value));",
    "  if ($('fname').value) q.push('f=' + encodeURIComponent($('fname').value));",
    "  if ($('dl').checked) q.push('download=1');",
    "  var out = location.origin + '/d?' + q.join('&');",
    "  $('out').textContent = out;",
    "  $('open').href = out;",
    "  $('open').style.display = 'inline-block';",
    '});',
    '</script>',
  ];
  return page('永久直链生成器', L.join('\n'));
}

async function requireAuth(request, url, env, asJson = false) {
  if (await isAuthed(request, url, env)) return null;
  if (asJson) return json({ ok: false, error: 'unauthorized', login: '/login' }, 401);
  return loginPage(url.pathname + url.search);
}

// 只做解析，不做鉴权、不代理文件
async function parseCore(request, url, env) {
  const selfHost = new URL(request.url).hostname;
  const raw = url.searchParams.get('u');
  const plain = url.searchParams.get('url');
  let share;
  if (raw) {
    try { share = b64urlDecode(raw); }
    catch { throw new ResolveError('u 参数不是合法的 base64url', '用 / 页面的生成器重新生成链接'); }
  } else if (plain) {
    share = plain;
  } else {
    throw new ResolveError('缺少 u（或 url）参数');
  }

  publicOrThrow(share, selfHost);

  const pwd = url.searchParams.get('p') || '';
  const explicit = url.searchParams.get('provider') || env.DEFAULT_PROVIDER || 'auto';
  const provider = detect(share, explicit, env);
  const resolved = await resolve(provider, { url: share, pwd, env, request, provider });

  publicOrThrow(resolved.url, selfHost);

  return {
    provider,
    resolved,
    filename: url.searchParams.get('f') || resolved.filename || '',
    mode: url.searchParams.get('mode') || env.DEFAULT_MODE || 'proxy',
    download: url.searchParams.get('download') === '1',
  };
}

async function apiParse(request, url, env) {
  const denied = await requireAuth(request, url, env, true);
  if (denied) return denied;
  const c = await parseCore(request, url, env);
  return json({
    ok: true,
    version: VERSION,
    provider: c.provider,
    realUrl: c.resolved.url,
    filename: c.filename,
    mode: c.mode,
    note: c.resolved.note || '',
    resolvedAt: new Date().toISOString(),
  });
}

async function directLink(request, url, env) {
  const denied = await requireAuth(request, url, env);
  if (denied) return denied;

  const c = await parseCore(request, url, env);
  const resolvedAt = new Date().toISOString();

  if (c.mode === 'redirect') {
    const h = new Headers({
      location: c.resolved.url,
      'cache-control': 'private, no-store',
      'x-wenxi-provider': c.provider,
      'x-wenxi-resolved-at': resolvedAt,
    });
    if (c.resolved.note) h.set('x-wenxi-note', encodeURIComponent(c.resolved.note).slice(0, 180));
    return new Response(null, { status: 302, headers: h });
  }

  const incoming = {};
  for (const k of ['range', 'if-range', 'if-none-match', 'if-modified-since', 'accept', 'accept-language']) {
    const v = request.headers.get(k);
    if (v) incoming[k] = v;
  }
  const upstreamHeaders = cleanUpstreamHeaders(c.resolved.headers || {}, incoming);
  const upstream = await fetch(c.resolved.url, {
    method: 'GET',
    headers: upstreamHeaders,
    redirect: 'follow',
  }).catch(() => null);

  if (!upstream) throw new ResolveError('回源请求失败', '上游直链可能已过期，重新访问本直链会再次解析');
  if (!upstream.ok && upstream.status !== 206) {
    return page('上游返回错误',
      `<p class="err">上游 HTTP ${upstream.status}</p><p>${esc(c.resolved.note || '直链可能已过期，请重新访问本永久直链触发再次解析。')}</p><p><a href="/">返回首页</a></p>`,
      502);
  }

  const headers = downstreamHeaders(upstream, c.filename, {
    download: c.download,
    provider: c.provider,
    resolvedAt,
    note: c.resolved.note,
  });
  return new Response(upstream.body, { status: upstream.status, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      switch (url.pathname) {
        case '/': return home(url, env);
        case '/health': return json({ ok: true, version: VERSION, providers: Object.keys(PROVIDERS), bridge: !!env.GOPEED_BRIDGE_URL });
        case '/login': return await handleLogin(request, url, env);
        case '/api/parse': return await apiParse(request, url, env);
        case '/d': return await directLink(request, url, env);
        default: return page('404', '<p>没有这个页面。</p><p><a href="/">返回首页</a></p>', 404);
      }
    } catch (e) {
      const isResolve = e instanceof ResolveError;
      const msg = e instanceof Error ? e.message : '内部错误';
      const hint = isResolve ? e.hint : '';
      return page('解析失败',
        `<p class="err">${esc(msg)}</p>${hint ? `<p>${esc(hint)}</p>` : ''}<p><a href="/">返回首页重新生成</a></p>`,
        isResolve ? 502 : 500);
    }
  },
};
