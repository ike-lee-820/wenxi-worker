# 文析 · Worker

跑在 Cloudflare Workers + D1 上的实时网盘解析与云盘文件管理。架构与登录机制对齐 [z7786/wenxi](https://github.com/z7786/wenxi)（AGPL-3.0）：把分享链接收进一条固定直链，每次访问由 Worker **当场解析**并把刚拿到的文件流式返回；网盘账号的登录信息存进 D1，随时切换多账号、自定义名称、保留配置。

## 鉴权边界

| 路由 | 是否需要密码 |
|---|---|
| `/` 主界面管理 | 需要（固定密码 `liyikui917`，登录后会话存 D1，30 天） |
| `/api/admin/*` 管理接口 | 沿用主界面登录态，不需要再次输入密码 |
| `/d` 永久直链 | 不需要 |
| `/api/parse` 在线解析 | 不需要 |
| `/api/fs` 文件浏览与搜索 | 不需要 |
| `/api/fs` 写操作（上传/删除/重命名/新建） | 默认沿用主界面会话；设 `REQUIRE_SESSION_FOR_WRITES = "0"` 可完全开放 |
| `/health` | 不需要 |

密码只守主界面这一扇门。直链不含密码，任何拿到链接的人都能触发解析，请自行评估公开部署的风险。

## 主界面

Apple HIG 风格：系统字体栈、大标题、毛玻璃导航栏、分段控件、inset grouped 列表、系统色、跟随系统深浅色、安全区适配，**全界面不使用 emoji**，图标一律内联线性 SVG。

五个分段：

- **直链**：粘贴分享链接与提取码，选账号、解析模式、返回方式，生成永久直链，可保存进 D1 统一管理。
- **账号**：wenxi 的登录机制搬到云端。多账号、自定义名称、启用/停用切换、排序序号、列表隐藏、根路径等配置保留；Cookie / Token / 口令 / 额外请求头以 AES-GCM 加密后写入 D1，列表只显示掩码。编辑时凭据留空即保持原值。
- **文件**：选账号后列目录、搜索、进入子目录；可新建文件夹、上传、重命名、删除、生成文件直链、加入收藏。
- **收藏**：常用文件与分享。
- **关于**：服务状态、部署与合规说明。

## 部署

```bash
npm install
npx wrangler login
npx wrangler d1 create wenxi-worker          # 得到 database_id
# 把 database_id 填进 wrangler.toml 的 [[d1_databases]]
npx wrangler d1 migrations apply wenxi-worker --remote
npx wrangler secret put ACCESS_PASSWORD      # 覆盖仓库里的演示密码
npx wrangler deploy
```

Worker 首次请求也会自动执行建表，迁移不是硬性前置，但建议按上面跑一次。本地调试用 `npm run d1:migrate:local` + `npm run dev`。

可选：接入自建 wenxi / Gopeed 后端来处理需要账号态、客户端签名的网盘。

```bash
npx wrangler secret put GOPEED_BRIDGE_URL    # 例如 https://bridge.example.com
npx wrangler secret put BRIDGE_KEY           # 可选鉴权
```

## 永久直链

```
/d?u=<分享链接的 base64url>&p=<提取码>&account=<账号ID>&provider=auto&mode=proxy
```

| 参数 | 说明 |
|---|---|
| `u` / `url` | 分享链接，支持 base64url 或明文 |
| `p` | 提取码 / 口令 |
| `account` | D1 中的账号 ID；解析时注入该账号的登录态 |
| `provider` | `auto` / `github` / `direct` / `bridge` / `lanzou` |
| `mode` | `proxy` 流式返回文件（默认，支持 Range）/ `redirect` 302 到真实直链 |
| `f` | 覆盖下载文件名 |
| `download` | `1` 强制附件下载 |

调试用 `/api/parse` 只看解析结果 JSON。因为上游直链会过期，这里不缓存直链也不缓存文件内容。

## 线上解析与任意云盘文件管理

解析链路：校验公网地址（防 SSRF 与回环）→ 识别网盘 → 从 D1 取对应账号凭据 → 实时请求解析接口 → 流式回传文件。

内置适配器：

| 适配器 | 解析 | 文件管理 | 状态 |
|---|---|---|---|
| `github` | 仓库 blob/raw、Releases 资源、gist raw | 列目录 / 搜索 / 读 / 上传 / 删除 / 重命名 / 新建（GitHub Contents API） | 可用，填 `owner/repo@分支` 与 Token 即可 |
| `direct` | 真实直链透传，注入账号登录态 | 通过桥接后端 | 可用 |
| `bridge` | 转发到自建 wenxi / Gopeed 后端 | 同一后端实现全部操作 | 配置后可用，任意网盘走这里 |
| `lanzou` | 公开分享页简易解析 | 通过桥接后端 | 实验，官方接口常变，建议走桥接 |

wenxi 客户端接了 17 家网盘，其中多数需要账号 Cookie、客户端签名或特定权益，且依赖 Go 的 Gopeed 核心，无法在 Workers 里原样运行。因此本项目提供**可插拔适配器 + D1 凭据 + 桥接协议**：账号里的「网盘类型」可以填任意标识（例如 `aliyun`、`baidu`、`quark`），非内置标识统一交给桥接后端，后端按标识实现对应网盘协议，即可在主界面管理该网盘的文件。

### 桥接协议

`POST {GOPEED_BRIDGE_URL}/parse`

```json
{ "url": "分享链接", "pwd": "提取码", "provider": "网盘标识",
  "account": { "id": "...", "label": "...", "config": {}, "credentials": {} } }
```

返回 `{ "url": "真实文件直链", "headers": {}, "filename": "文件名", "note": "" }`。

`POST {GOPEED_BRIDGE_URL}/fs`

```json
{ "op": "list|search|stat|get|put|mkdir|delete|rename",
  "provider": "网盘标识", "path": "/", "q": "", "to": "", "content": "base64",
  "account": { "...同上..." } }
```

列表返回 `{ "items": [{ "name", "path", "type": "dir|file", "size", "url", "provider" }] }`；写操作返回 `{ "ok": true }`。可选请求头 `X-Bridge-Key`。

新增一家网盘也可以直接在代码里扩展：解析加 `src/providers/` 模块并注册到 `src/registry.js`；文件管理在 `src/fs.js` 加对应分支。

## 安全设计

- 所有传入 URL 与解析出的上游地址都过 `assertPublicUrl()`：拒绝内网、环回、链路本地、云元数据、自定义端口与指向 Worker 自身。
- 网盘凭据加密落 D1，列表接口只返回掩码；文件管理接口不回显 Cookie / Token。
- 管理会话令牌只存哈希于 D1，Cookie 为 HttpOnly + Secure + SameSite=Lax。
- 回源只透传白名单请求头，响应 `Cache-Control: private, no-store`，不缓存文件内容。
- 写操作默认沿用主界面登录态，避免公开 Worker 被当成任意文件删除接口。若设为完全开放，请自行加 Cloudflare Access 或 WAF 规则。
- 仓库不含任何 GitHub Token、`.dev.vars`、Cookie 或账号备份。

## 目录

```
src/index.js          路由与鉴权边界
src/ui.js             Apple HIG 主界面（无 emoji）
src/auth.js           管理端登录
src/db.js             D1 数据层
src/crypto.js         凭据加密 / 会话哈希
src/fs.js             统一文件管理 + GitHub / 桥接适配器
src/registry.js       解析器注册与自动识别
src/providers/        各网盘解析适配器
src/util.js           SSRF 校验、头清洗、HIG 错误页
migrations/0001_init.sql
```

## 合规

仅供你自己拥有或已获授权的文件做私有直链与个人管理。请遵守各网盘服务条款、版权法与所在地法规，不要用于绕过付费/权限、批量抓取或公开分发未授权内容。本项目与 wenxi 均非任何网盘的官方客户端，网盘名称与标识归对应服务所有。基于 AGPL-3.0 项目的架构思路，本项目同样采用 **AGPL-3.0-or-later**，二次部署与修改请保留许可与署名。
