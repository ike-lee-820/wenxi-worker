// 解析器注册表 + 网盘自动识别
import * as direct from './providers/direct.js';
import * as github from './providers/github.js';
import * as lanzou from './providers/lanzou.js';
import * as bridge from './providers/bridge.js';

export const PROVIDERS = {
  auto: { label: '自动识别' },
  direct: { label: '直链透传', run: direct.resolve },
  github: { label: 'GitHub 仓库 / Releases', run: github.resolve },
  bridge: { label: '自建解析后端 (wenxi / Gopeed)', run: bridge.resolve },
  lanzou: { label: '蓝奏云（实验）', run: lanzou.resolve, experimental: true },
};

export function detect(rawUrl, explicit, env) {
  if (explicit && explicit !== 'auto' && PROVIDERS[explicit]) return explicit;
  let h = '';
  try { h = new URL(rawUrl).hostname.toLowerCase(); } catch { return 'direct'; }

  if (h === 'github.com' || h.endsWith('.githubusercontent.com') || h === 'gist.github.com') return 'github';
  if (/lanzou|lanjume|lanzoux|lanzoui|lanzouj|woozooo/.test(h)) return 'lanzou';
  if (env.GOPEED_BRIDGE_URL) return 'bridge';
  return 'direct';
}

export async function resolve(provider, ctx) {
  const p = PROVIDERS[provider];
  if (!p || !p.run) throw new Error(`未知解析模式：${provider}`);
  return p.run(ctx);
}
