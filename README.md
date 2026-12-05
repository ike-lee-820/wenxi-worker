# 文析 · Worker（wenxi-worker）

一个跑在 **Cloudflare Workers** 上的「网盘解析永久直链」服务。架构灵感来自 [z7786/wenxi](https://github.com/z7786/wenxi)（AGPL-3.0）：把分享链接 + 提取码收进一条固定 URL，每次访问由 Worker **当场解析**、再把刚拿到的文件流式返回。

> 网盘给出的真实直链通常几分钟到几小时就过期，所以这里**不缓存直链、不缓存文件内容**。「永久」的是你手里那条固定链接，不是上游地址。

## 它怎么工作

```
固定直链 /d?u=<分享链接>&p=<提取码>&k=<密码>
        │
        ▼
Worker 校验密码 → 自动识别网盘 → 实时请求解析接口 → 拿到 fresh 直链
        │
        ├─ mode=proxy（默认）  Worker 带 Referer/Cookie 拉取并流式回传文件
        └─ mode=redirect       302 跳到真实直链（需上游不校验来源时才稳）
```

默认 `proxy` 模式对应需求里的「返回刚解析的文件」：浏览器/播放器收到的就是文件本身，支持 `Range`（断点续播/续传），呼应 wenxi 内置播放器的行为。

## 快速部署

```bash
npm install
npx wrangler login
npx wrangler secret put COOKIE_SECRET     # 随便生成一段长随机串
npx wrangler deploy
```

部署后到 Cloudflare 控制台把 `ACCESS_PASSWORD` 改成你自己的密码（或用 `npm run secret:password`）。`wrangler.toml` 里预置的 `liyikui917` 只是按需求给的演示凭证，**不建议长期公开使用**。

需要接需要登录态的网盘时：

```bash
npx wrangler secret put GOPEED_BRIDGE_URL   # 自建 wenxi / Gopeed 解析后端 /parse
npx wrangler secret put BRIDGE_KEY          # 可选，后端鉴权
```

## 直链格式

打开 `/` 可以用表单生成，也可以手拼：

| 参数 | 含义 |
|---|---|
| `u` | 分享链接的 base64url（也兼容明文 `url=`） |
| `p` | 提取码 / 口令，可空 |
| `k` | 访问密码；留空则走登录页写 Cookie |
| `provider` | `auto` / `github` / `direct` / `lanzou` / `bridge` |
| `mode` | `proxy`（默认）/ `redirect` |
| `f` | 覆盖下载文件名 |
| `download` | `1` → 附件下载，否则 inline 播放 |

鉴权三选一：`?k=`、请求头 `X-Access-Key` / `Authorization: Bearer`、或访问 `/login` 后写入的 30 天 HttpOnly Cookie。把 `k` 写进直链最省事，但会留在浏览器历史里；想干净就留空让登录页发 Cookie。

调试用 `GET /api/parse?...` 只看解析结果 JSON，不传文件；`GET /health` 看版本与已注册解析器。

## 已接入的解析能力

| 模式 | 状态 | 说明 |
|---|---|---|
| `github` | ✅ 可用 | 仓库文件 / `blob` → raw、Releases 资源链接。对应 wenxi 的 GitHub 文件源 |
| `direct` | ✅ 可用 | 已是真实直链时透传，并补上统一鉴权与 Range |
| `bridge` | ✅ 配置后可用 | 把分享链接转交自建 wenxi / Gopeed 后端，拿到 `{url, headers, filename}` |
| `lanzou` | ⚠️ 实验 | 公开分享页简易解析；官方接口常变、出口 IP 常被拦，失败会明确提示改走 bridge |

wenxi 客户端接了 17 家网盘，但其中多数需要账号 Cookie / 客户端签名 / 特定权益，且它依赖 Go 的 Gopeed 核心——这些**没法在 Workers 里原样跑**。因此本项目提供的是「可插拔解析框架 + 几个真实可用示例 + 对接自建后端的桥」，而不是假装 17 家全开箱即用。

### 新增一家网盘

1. 在 `src/providers/` 加一个模块，导出 `async resolve({ url, pwd, env, request, provider })`，返回 `{ url, headers?, filename?, note? }`；失败抛 `ResolveError(message, hint)`。
2. 在 `src/registry.js` 的 `PROVIDERS` 注册，并在 `detect()` 里加域名匹配。
3. 需要登录态的，优先走 `bridge`，别把 Cookie 硬编码进 Worker。

桥接后端约定：`POST GOPEED_BRIDGE_URL`，JSON `{ url, pwd, provider }`，可选头 `X-Bridge-Key`；返回 `{ url, headers?, filename?, note? }`。

## 安全设计

- 所有用户传入的 URL 与解析出的上游地址都过 `assertPublicUrl()`：拒绝内网 / 环回 / 链路本地 / 云元数据地址、自定义端口，并禁止指向 Worker 自身（防 SSRF 与递归回环）。
- 代理回源时只透传白名单请求头，过滤 hop-by-hop 与 `cf-*` 头；响应一律 `Cache-Control: private, no-store`，不落盘、不缓存文件。
- 上游错误只回显状态码与提示，不回显 Cookie / 签名参数。
- 登录 Cookie 用 HMAC-SHA256 签发（`COOKIE_SECRET`，未配置时由访问密码派生），HttpOnly + Secure + SameSite=Lax。
- 仓库不含任何 GitHub Token、`.dev.vars` 或账号 Cookie。

## 合规声明

仅供**你自己拥有或已获授权**的分享资源做个人私有直链使用。请遵守各网盘服务条款、版权法与所在地法规；不要用于绕过付费/权限、批量抓取或公开分发未授权内容。本项目与 wenxi 均非任何网盘的官方客户端，网盘名称与标识归对应服务所有。因基于 AGPL-3.0 项目的架构思路，本项目同样采用 **AGPL-3.0-or-later**，二次部署/修改请保留许可与署名。

## 相关

- 原项目：https://github.com/z7786/wenxi
- 技术栈：Cloudflare Workers（原生 Fetch / WebCrypto / Streams），零运行时依赖
