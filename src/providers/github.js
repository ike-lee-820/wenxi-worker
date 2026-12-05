import { ResolveError } from './types.js';
import { credsToHeaders } from '../util.js';

// GitHub 文件源：仓库文件 / Releases 资源，支持 D1 中保存的 GitHub Token
export async function resolve({ url, account }) {
  let u;
  try { u = new URL(url); } catch { throw new ResolveError('GitHub 链接格式不合法'); }

  const h = u.hostname.toLowerCase();
  const parts = u.pathname.split('/').filter(Boolean);
  let out = url;
  let filename = parts.at(-1) || 'download';

  if (h === 'github.com' && parts[2] === 'releases' && parts[3] === 'download') {
    out = url;
  } else if (h === 'github.com' && ['blob', 'raw'].includes(parts[2]) && parts.length >= 5) {
    const owner = parts[0], repo = parts[1], ref = parts[3];
    const path = parts.slice(4).join('/');
    out = 'https://raw.githubusercontent.com/' + owner + '/' + repo + '/' + ref + '/' + path;
    filename = path.split('/').pop() || filename;
  } else if (h === 'raw.githubusercontent.com' || h === 'gist.githubusercontent.com' || h === 'api.github.com') {
    out = url;
  } else if (h === 'github.com' && parts[2] === 'releases') {
    throw new ResolveError('Releases 标签页不是单个文件', '请复制具体资源链接：/releases/download/<tag>/<asset>');
  } else {
    throw new ResolveError('无法识别的 GitHub 文件链接', '支持仓库 blob/raw、Releases 资源、gist raw');
  }

  const headers = { 'user-agent': 'WenxiWorker/2.0', ...credsToHeaders(account) };
  return { url: out, filename, headers };
}
