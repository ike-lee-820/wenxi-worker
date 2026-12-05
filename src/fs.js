// 统一文件管理抽象：列目录 / 搜索 / 读取 / 上传 / 新建 / 重命名 / 删除
// 适配器可插拔：GitHub 文件源可直接读写；任意网盘通过自建 wenxi / Gopeed 桥接后端接入。
import { ResolveError } from './providers/types.js';
import { assertPublicUrl, credsToHeaders } from './util.js';

function githubRepo(account) {
  const raw = (account?.baseUrl || account?.config?.repo || '').trim();
  const m = raw.replace(/^https?:\/\/github\.com\//i, '').replace(/\/$/, '').match(/^([^/@]+)\/([^/@#]+)(?:[@#](.+))?$/);
  if (!m) throw new ResolveError('GitHub 账号缺少仓库配置', '在账号的「入口 / API 地址」填写 owner/repo@分支，例如 z7786/wenxi@main');
  return { owner: m[1], repo: m[2].replace(/\.git$/, ''), ref: m[3] || account?.config?.ref || 'main' };
}

async function gh(account, method, apiPath, body, selfHost) {
  const { owner, repo, ref } = githubRepo(account);
  const url = 'https://api.github.com/repos/' + owner + '/' + repo + apiPath + (apiPath.includes('?') ? '&' : '?') + 'ref=' + encodeURIComponent(ref);
  assertPublicUrl(url, selfHost);
  const headers = {
    'accept': 'application/vnd.github+json',
    'user-agent': 'WenxiWorker/2.0',
    'x-github-api-version': '2022-11-28',
    ...credsToHeaders(account),
  };
  if (body !== undefined) headers['content-type'] = 'application/json';
  const r = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }).catch(() => null);
  if (!r) throw new ResolveError('GitHub API 不可达');
  if (!r.ok) throw new ResolveError('GitHub API HTTP ' + r.status, r.status === 401 || r.status === 403 ? '检查账号 Token 权限（私有仓库需要 repo 范围）' : '');
  if (r.status === 204) return {};
  return r.json();
}

function itemFromGithub(x, pathPrefix, provider) {
  return {
    name: x.name,
    path: pathPrefix ? pathPrefix.replace(/\/$/, '') + '/' + x.name : '/' + x.name,
    type: x.type === 'dir' ? 'dir' : 'file',
    size: x.size ?? null,
    sha: x.sha || null,
    url: x.download_url || x.url || null,
    provider,
  };
}

async function githubFs(op, ctx) {
  const { account, path, q, to, content, selfHost } = ctx;
  const clean = String(path || '/').replace(/^\/+/, '');
  const apiPath = '/contents/' + clean.split('/').filter(Boolean).map(encodeURIComponent).join('/');
  const { owner, repo, ref } = githubRepo(account);

  if (op === 'list' || op === 'search' || op === 'stat') {
    const data = await gh(account, 'GET', apiPath, undefined, selfHost);
    const arr = Array.isArray(data) ? data : [data];
    let items = arr.map((x) => itemFromGithub(x, clean ? '/' + clean : '', 'github'));
    if (op === 'stat') return { items: items.slice(0, 1) };
    if (q) items = items.filter((x) => x.name.toLowerCase().includes(String(q).toLowerCase()));
    return { items, path: '/' + clean };
  }
  if (op === 'get') {
    const data = await gh(account, 'GET', apiPath, undefined, selfHost);
    if (Array.isArray(data)) throw new ResolveError('这是一个目录，不是文件');
    return {
      url: data.download_url || ('https://raw.githubusercontent.com/' + owner + '/' + repo + '/' + ref + '/' + clean),
      headers: credsToHeaders(account),
      filename: data.name,
      provider: 'github',
    };
  }
  if (op === 'put') {
    if (!content) throw new ResolveError('缺少文件内容');
    const body = { message: 'wenxi-worker: upload ' + clean, content, branch: ref };
    const cur = await gh(account, 'GET', apiPath, undefined, selfHost).catch(() => null);
    if (cur && cur.sha) body.sha = cur.sha;
    await gh(account, 'PUT', apiPath, body, selfHost);
    return { ok: true };
  }
  if (op === 'mkdir') {
    // Git 不保存空目录，用 .gitkeep 占位
    const body = { message: 'wenxi-worker: mkdir ' + clean, content: 'Cg==', branch: ref };
    await gh(account, 'PUT', apiPath + '/.gitkeep', body, selfHost);
    return { ok: true, note: 'Git 无空目录，已写入 .gitkeep 占位' };
  }
  if (op === 'delete') {
    const data = await gh(account, 'GET', apiPath, undefined, selfHost);
    await gh(account, 'DELETE', apiPath, { message: 'wenxi-worker: delete ' + clean, sha: data.sha, branch: ref }, selfHost);
    return { ok: true };
  }
  if (op === 'rename') {
    const data = await gh(account, 'GET', apiPath, undefined, selfHost);
    const dest = String(to || '').replace(/^\/+/, '');
    if (!dest) throw new ResolveError('缺少目标路径');
    await gh(account, 'PUT', '/contents/' + dest, { message: 'wenxi-worker: rename', content: data.content || '', branch: ref }, selfHost);
    await gh(account, 'DELETE', apiPath, { message: 'wenxi-worker: rename', sha: data.sha, branch: ref }, selfHost);
    return { ok: true };
  }
  throw new ResolveError('GitHub 适配器不支持操作：' + op);
}

async function bridgeFs(op, ctx) {
  const { env, account, provider, selfHost } = ctx;
  const base = env.GOPEED_BRIDGE_URL || account?.baseUrl;
  if (!base) throw new ResolveError('未配置文件管理后端', '配置 GOPEED_BRIDGE_URL，或在账号的「入口 / API 地址」填写自建 wenxi / Gopeed 后端');
  const endpoint = base.replace(/\/$/, '') + '/fs';
  assertPublicUrl(endpoint, selfHost);
  const headers = { 'content-type': 'application/json' };
  if (env.BRIDGE_KEY) headers['x-bridge-key'] = env.BRIDGE_KEY;
  const r = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      op, provider, path: ctx.path || '/', q: ctx.q || '', to: ctx.to || '',
      content: ctx.content || '', pwd: ctx.pwd || '',
      account: account ? { id: account.id, label: account.label, provider: account.provider, config: account.config, credentials: account.credentials } : null,
    }),
  }).catch(() => null);
  if (!r) throw new ResolveError('文件管理后端不可达');
  if (!r.ok) throw new ResolveError('文件管理后端 HTTP ' + r.status);
  return r.json();
}

export async function fsCall(op, ctx) {
  const provider = ctx.provider || ctx.account?.provider;
  if (!ctx.account && provider !== 'github') {
    throw new ResolveError('请先在主界面选择网盘账号', '文件管理需要 D1 中保存的登录信息');
  }
  if (provider === 'github') return githubFs(op, ctx);
  if (envHasBridge(ctx.env, ctx.account) || provider === 'bridge') return bridgeFs(op, ctx);
  throw new ResolveError('网盘 ' + (provider || '未指定') + ' 尚无文件管理适配器',
    '配置 GOPEED_BRIDGE_URL 对接自建 wenxi / Gopeed 后端，或新增 src/fs.js 适配器');
}

function envHasBridge(env, account) {
  return !!(env?.GOPEED_BRIDGE_URL || account?.baseUrl);
}

