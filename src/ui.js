// Apple HIG 风格管理界面。无 emoji，图标一律使用内联线性 SVG。
import { VERSION, esc } from './util.js';
import { PROVIDERS } from './registry.js';

const CSS = `
:root{color-scheme:light dark;
 --bg:#F2F2F7;--card:#FFFFFF;--fill:rgba(120,120,128,.12);--fill2:rgba(120,120,128,.08);
 --label:#000000;--secondary:rgba(60,60,67,.60);--tertiary:rgba(60,60,67,.30);
 --sep:rgba(60,60,67,.20);--blue:#007AFF;--green:#34C759;--red:#FF3B30;--orange:#FF9500;
 --shadow:0 1px 2px rgba(0,0,0,.04),0 8px 24px rgba(0,0,0,.06);}
@media(prefers-color-scheme:dark){:root{
 --bg:#000000;--card:#1C1C1E;--fill:rgba(118,118,128,.24);--fill2:rgba(118,118,128,.16);
 --label:#FFFFFF;--secondary:rgba(235,235,245,.60);--tertiary:rgba(235,235,245,.30);
 --sep:rgba(84,84,88,.60);--blue:#0A84FF;--green:#30D158;--red:#FF453A;--orange:#FF9F0A;
 --shadow:0 1px 2px rgba(0,0,0,.3),0 8px 24px rgba(0,0,0,.4);}}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--label);
 font:15px/1.45 -apple-system,BlinkMacSystemFont,"SF Pro Text","SF Pro Display","Helvetica Neue","PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;
 padding:0 env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
.wrap{max-width:600px;margin:0 auto;padding:0 16px 72px}
.nav{position:sticky;top:0;z-index:20;margin:0 -16px;padding:env(safe-area-inset-top) 16px 10px;
 background:color-mix(in srgb,var(--bg) 78%,transparent);
 -webkit-backdrop-filter:saturate(180%) blur(20px);backdrop-filter:saturate(180%) blur(20px);
 border-bottom:.5px solid var(--sep)}
.navrow{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;padding-top:14px}
h1{margin:0;font-size:34px;line-height:1.08;letter-spacing:-.8px;font-weight:700}
.nav .sub{margin:3px 0 0;color:var(--secondary);font-size:13px}
.linkbtn{border:0;background:none;color:var(--blue);font-size:15px;padding:8px 0;cursor:pointer;font-family:inherit}
.seg{display:flex;gap:2px;background:var(--fill);border-radius:9px;padding:2px;margin:16px 0 4px}
.seg button{flex:1;border:0;background:transparent;color:var(--label);font:600 13px/1 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;
 padding:9px 2px;border-radius:7px;cursor:pointer;font-family:inherit;display:flex;align-items:center;justify-content:center;gap:5px}
.seg button.on{background:var(--card);box-shadow:0 1px 3px rgba(0,0,0,.14)}
.seg svg{width:14px;height:14px}
.gtitle{display:flex;justify-content:space-between;align-items:center;margin:26px 4px 8px;color:var(--secondary);font-size:13px;font-weight:400}
.gtitle .act{color:var(--blue);cursor:pointer}
.list{background:var(--card);border-radius:12px;box-shadow:var(--shadow);overflow:hidden}
.row{display:flex;align-items:center;gap:12px;padding:11px 16px;min-height:44px;border-bottom:.5px solid var(--sep)}
.row:last-child{border-bottom:0}
.row .ico{width:22px;height:22px;flex:0 0 22px;color:var(--blue);display:flex;align-items:center;justify-content:center}
.row .ico svg{width:19px;height:19px}
.row .txt{flex:1;min-width:0}
.row .t{font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.row .d{color:var(--secondary);font-size:12px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.row .side{color:var(--secondary);font-size:13px;flex:0 0 auto;max-width:42%;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.row .go{color:var(--tertiary);font-size:17px;line-height:1}
.card{background:var(--card);border-radius:12px;box-shadow:var(--shadow);padding:2px 0;margin-top:8px}
.field{padding:10px 16px;border-bottom:.5px solid var(--sep)}
.field:last-child{border-bottom:0}
.field label{display:block;color:var(--secondary);font-size:12px;margin:0 0 6px}
input,select,textarea{width:100%;border:0;outline:none;background:transparent;color:var(--label);
 font:15px/1.35 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;padding:6px 0;font-family:inherit}
input::placeholder,textarea::placeholder{color:var(--tertiary)}
select{appearance:none;padding-right:20px;background:transparent}
textarea{resize:vertical;min-height:64px}
.inline{display:flex;gap:10px;align-items:center}
.inline>*{flex:1}
.switchrow{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:11px 16px;border-bottom:.5px solid var(--sep)}
.switchrow:last-child{border-bottom:0}
.switchrow span{font-size:15px}
input[type=checkbox]{width:51px;height:31px;appearance:none;background:var(--fill);border-radius:99px;position:relative;flex:0 0 51px;cursor:pointer;transition:.2s}
input[type=checkbox]:after{content:"";position:absolute;top:2px;left:2px;width:27px;height:27px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.2);transition:.2s}
input[type=checkbox]:checked{background:var(--green)}
input[type=checkbox]:checked:after{transform:translateX(20px)}
.btn{display:block;width:100%;padding:13px 16px;border:0;border-radius:12px;background:var(--blue);color:#fff;
 font:600 15px/1 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;cursor:pointer;font-family:inherit;text-align:center;margin-top:14px}
.btn:active{opacity:.72}
.btn.sec{background:var(--fill);color:var(--blue)}
.btn.danger{background:var(--fill);color:var(--red)}
.btn.small{width:auto;padding:9px 14px;font-size:13px;margin:0;display:inline-block}
.btnbar{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px}
.btnbar .btn{margin-top:0;flex:1;min-width:110px}
.note{color:var(--secondary);font-size:12px;margin:10px 4px 0;line-height:1.5}
.badge{display:inline-block;font-size:11px;padding:2px 7px;border-radius:6px;background:var(--fill);color:var(--secondary);font-weight:600}
.badge.on{background:color-mix(in srgb,var(--green) 18%,transparent);color:var(--green)}
.badge.off{background:color-mix(in srgb,var(--orange) 18%,transparent);color:var(--orange)}
.badge.exp{background:color-mix(in srgb,var(--orange) 18%,transparent);color:var(--orange)}
.out{background:var(--card);border-radius:12px;box-shadow:var(--shadow);padding:14px 16px;margin-top:12px;
 font:12px/1.6 ui-monospace,SFMono-Regular,Menlo,monospace;word-break:break-all;color:var(--secondary)}
.toast{position:fixed;left:50%;bottom:calc(28px + env(safe-area-inset-bottom));transform:translate(-50%,20px);
 background:color-mix(in srgb,var(--label) 86%,transparent);color:var(--bg);padding:11px 18px;border-radius:12px;
 font-size:13px;font-weight:600;opacity:0;pointer-events:none;transition:.25s;z-index:60;box-shadow:var(--shadow);max-width:86vw;text-align:center}
.toast.show{opacity:1;transform:translate(-50%,0)}
.empty{color:var(--secondary);text-align:center;padding:26px 12px;font-size:13px}
.sheet{position:fixed;inset:0;z-index:40;background:rgba(0,0,0,.35);display:none;align-items:flex-end;justify-content:center}
.sheet.on{display:flex}
.sheet .panel{width:100%;max-width:600px;max-height:88vh;overflow:auto;background:var(--bg);border-radius:18px 18px 0 0;
 padding:8px 16px calc(28px + env(safe-area-inset-bottom));box-shadow:0 -8px 40px rgba(0,0,0,.2)}
.sheet .bar{width:36px;height:5px;border-radius:3px;background:var(--tertiary);margin:6px auto 14px}
.sheet h2{margin:0 0 4px;font-size:20px;letter-spacing:-.4px}
.hr{height:.5px;background:var(--sep);margin:14px 0}
code{font:12px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;background:var(--fill);padding:1px 5px;border-radius:4px}
`;

const P = {
  link: '<path d="M10 13a5 5 0 0 0 7.1 0l2-2a5 5 0 0 0-7.1-7.1L10.8 5.1"/><path d="M14 11a5 5 0 0 0-7.1 0l-2 2A5 5 0 0 0 12 20.1l1.2-1.2"/>',
  folder: '<path d="M2.5 6.5a2 2 0 0 1 2-2H9l2 2.4h7.5a2 2 0 0 1 2 2v9.6a2 2 0 0 1-2 2h-14a2 2 0 0 1-2-2z"/>',
  person: '<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c.6-3.6 3.4-5.6 7.5-5.6s6.9 2 7.5 5.6"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.6v.6"/>',
  file: '<path d="M6 2.8h7l5 5V21a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V3.8a1 1 0 0 1 1-1z"/><path d="M13 2.8v5h5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M5 7h14M9 7V4.8h6V7M7 7l1 13h8l1-13"/>',
  back: '<path d="m14 5-7 7 7 7"/>',
};
function svg(name) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[name] || P.file) + '</svg>';
}

function shell(title, sub, body, opts = {}) {
  return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,maximum-scale=1">' +
    '<meta name="theme-color" content="#F2F2F7" media="(prefers-color-scheme: light)">' +
    '<meta name="theme-color" content="#000000" media="(prefers-color-scheme: dark)">' +
    '<meta name="apple-mobile-web-app-capable" content="yes">' +
    '<title>' + esc(title) + '</title><style>' + CSS + '</style></head><body>' +
    '<div class="wrap"><div class="nav"><div class="navrow"><div>' +
    '<h1>' + esc(title) + '</h1><p class="sub">' + esc(sub) + '</p></div>' +
    (opts.login ? '' : '<button class="linkbtn" id="logout">退出</button>') +
    '</div></div>' + body + '</div><div class="toast" id="toast"></div>' +
    (opts.script || '') + '</body></html>';
}

export function loginPage(next = '/', err = '') {
  const body =
    '<div class="gtitle">管理端登录</div>' +
    '<div class="card">' +
      '<div class="field"><label for="key">访问密码</label><input id="key" type="password" placeholder="请输入访问密码" autocomplete="current-password" required></div>' +
      '<div class="switchrow"><span>保持登录 30 天</span><input type="checkbox" checked disabled></div>' +
    '</div>' +
    (err ? '<p class="note" style="color:var(--red)">' + esc(err) + '</p>' : '') +
    '<button class="btn" id="doLogin">登录</button>' +
    '<p class="note">仅管理界面需要密码。直链解析、在线解析与文件浏览均无需登录，会话信息存于 D1。</p>' +
    '<div class="gtitle">关于</div><div class="list">' +
      '<div class="row"><div class="ico">' + svg('info') + '</div><div class="txt"><div class="t">文析 · Worker</div><div class="d">实时解析永久直链 · v' + VERSION + '</div></div></div>' +
    '</div>';
  const script = '<script>' + [
    "var $=function(i){return document.getElementById(i)};",
    "function go(){fetch('/api/admin/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({key:$('key').value})}).then(function(r){return r.json()}).then(function(j){if(j.ok){location.href=" + JSON.stringify(/^\/(?!\/)/.test(next) ? next : '/') + "}else{toast('登录失败')}}).catch(function(){toast('网络错误')})}",
    "$('doLogin').addEventListener('click',go);",
    "$('key').addEventListener('keydown',function(e){if(e.key==='Enter')go()});",
    "function toast(m){var t=$('toast');t.textContent=m;t.classList.add('show');setTimeout(function(){t.classList.remove('show')},2200)}",
    '</' + 'script>',
  ].join('');
  return new Response(shell('文析', '管理端登录', body, { login: true, script }), {
    status: 401,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
  });
}

const TABS = [['link', '直链'], ['accounts', '账号'], ['files', '文件'], ['favorites', '收藏'], ['about', '关于']];

export function adminPage(env) {
  const seg = TABS.map(([k, t], i) => '<button data-tab="' + k + '" class="' + (i === 0 ? 'on' : '') + '">' + svg(k === 'accounts' ? 'person' : k === 'favorites' ? 'star' : k === 'files' ? 'folder' : k === 'about' ? 'info' : 'link') + t + '</button>').join('');
  const providerOpts = Object.entries(PROVIDERS).filter(([k]) => k !== 'auto')
    .map(([k, v]) => '<option value="' + k + '">' + esc(v.label) + '</option>').join('');

  const body =
    '<div class="seg" id="seg">' + seg + '</div>' +
    '<div id="panels"></div>' +
    '<div class="sheet" id="sheet"><div class="panel"><div class="bar"></div><div id="sheetBody"></div></div></div>';

  const script = '<script>' + [
    "window.WX={providers:" + JSON.stringify(Object.entries(PROVIDERS).map(([k, v]) => [k, v.label, !!v.experimental])) + ",bridge:" + JSON.stringify(!!env.GOPEED_BRIDGE_URL) + ",version:" + JSON.stringify(VERSION) + "};",
    "var $=function(i){return document.getElementById(i)};",
    "var S={tab:'link',accounts:[],favs:[],links:[],account:'',path:'',entries:[],busy:false};",
    "function toast(m){var t=$('toast');t.textContent=m;t.classList.add('show');setTimeout(function(){t.classList.remove('show')},2200)}",
    "function api(p,o){return fetch(p,Object.assign({headers:{'content-type':'application/json'}},o||{})).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||('HTTP '+r.status));return j})})}",
    "function esc(s){return String(s==null?'':s).replace(/[&<>\"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',\"'\":'&#39;'}[c]})}",
    "function b64(s){var b=new TextEncoder().encode(s),x='';b.forEach(function(v){x+=String.fromCharCode(v)});return btoa(x).split('+').join('-').split('/').join('_').split('=').join('')}",
    "function ico(n){return '<span class=\"ico\">'+({link:'" + svg('link').replace(/'/g, "\\'") + "',folder:'" + svg('folder').replace(/'/g, "\\'") + "',person:'" + svg('person').replace(/'/g, "\\'") + "',star:'" + svg('star').replace(/'/g, "\\'") + "',file:'" + svg('file').replace(/'/g, "\\'") + "',info:'" + svg('info').replace(/'/g, "\\'") + "'}[n]||'')+'</span>'}",
    "function row(a,b,c,d,e){return '<div class=\"row\">'+a+'<div class=\"txt\"><div class=\"t\">'+esc(b)+'</div>'+(c?'<div class=\"d\">'+esc(c)+'</div>':'')+'</div>'+(d?'<div class=\"side\">'+esc(d)+'</div>':'')+(e||'')+'</div>'}",
    "function group(t,inner,act){return '<div class=\"gtitle\"><span>'+t+'</span>'+(act||'')+'</div><div class=\"list\">'+inner+'</div>'}",
    "function empty(t){return '<div class=\"list\"><div class=\"empty\">'+t+'</div></div>'}",

    // ---------- 直链 ----------
    "function pLink(){",
    " var opts='<option value=\"\">不指定账号（自动匹配）</option>'+S.accounts.map(function(a){return '<option value=\"'+a.id+'\">'+esc(a.label)+' · '+esc(a.provider)+'</option>'}).join('');",
    " return group('生成永久直链','', '')",
    " + '<div class=\"card\">'",
    " + '<div class=\"field\"><label>分享链接或文件直链</label><input id=\"lk_url\" type=\"url\" placeholder=\"https://...\"></div>'",
    " + '<div class=\"field\"><label>提取码 / 口令</label><input id=\"lk_pwd\" placeholder=\"可空\"></div>'",
    " + '<div class=\"field\"><label>网盘账号</label><select id=\"lk_acc\">'+opts+'</select></div>'",
    " + '<div class=\"field\"><label>解析模式</label><select id=\"lk_provider\"><option value=\"auto\">自动识别</option>'+WX.providers.filter(function(p){return p[0]!=='auto'}).map(function(p){return '<option value=\"'+p[0]+'\">'+esc(p[1])+(p[2]?'（实验）':'')+'</option>'}).join('')+'</select></div>'",
    " + '<div class=\"field\"><label>返回方式</label><select id=\"lk_mode\"><option value=\"proxy\">流式返回文件</option><option value=\"redirect\">302 跳转真实直链</option></select></div>'",
    " + '<div class=\"field\"><label>下载文件名</label><input id=\"lk_name\" placeholder=\"可空，自动推断\"></div>'",
    " + '<div class=\"switchrow\"><span>强制附件下载</span><input type=\"checkbox\" id=\"lk_dl\"></div>'",
    " + '</div>'",
    " + '<div class=\"btnbar\"><button class=\"btn\" id=\"lk_gen\">生成直链</button><button class=\"btn sec\" id=\"lk_save\">保存</button></div>'",
    " + '<div class=\"out\" id=\"lk_out\">生成的永久直链会出现在这里</div>'",
    " + '<p class=\"note\">直链不含访问密码，任何拿到链接的人都能触发解析。每次访问都会重新解析，不缓存过期地址。</p>'",
    " + group('已保存的直链', S.links.length?S.links.map(function(l){return row(ico('link'),l.label,l.target,'', '<span class=\"go\" data-dellink=\"'+l.id+'\">×</span>')}).join(''):'<div class=\"empty\">还没有保存的直链</div>');",
    "}",

    // ---------- 账号 ----------
    "function pAccounts(){",
    " var inner=S.accounts.length?S.accounts.map(function(a){var badge='<span class=\"badge '+(a.active?'on':'off')+'\">'+(a.active?'启用':'停用')+'</span>';",
    "  return row(ico('person'),a.label,a.provider+(a.baseUrl?' · '+a.baseUrl:'')+' · 凭据 '+Object.keys(a.credentials||{}).length+' 项',badge,'<span class=\"go\" data-editacc=\"'+a.id+'\">›</span>')}).join(''):'<div class=\"empty\">还没有添加网盘账号</div>';",
    " return group('网盘登录信息存于 D1',inner,'<span class=\"act\" id=\"acc_add\">添加</span>')",
    " + '<p class=\"note\">对齐 wenxi 客户端：可保存多个账号、自定义名称、保留配置（排序、隐藏、根路径），随时切换启用状态。凭据以 AES-GCM 加密后入库。</p>'",
    " + '<p class=\"note\">解析时 Worker 会从 D1 取出对应网盘的 Cookie / Token 注入请求，从而实现需要登录态的线上解析。</p>'",
    "}",

    // ---------- 文件 ----------
    "function pFiles(){",
    " var opts=S.accounts.map(function(a){return '<option value=\"'+a.id+'\"'+(S.account===a.id?' selected':'')+'>'+esc(a.label)+' · '+esc(a.provider)+'</option>'}).join('');",
    " var rows=S.entries.length?S.entries.map(function(f,i){",
    "  var meta=f.size!=null?fmtSize(f.size):(f.type==='dir'?'文件夹':'文件');",
    "  return row(ico(f.type==='dir'?'folder':'file'),f.name,f.path||'',meta,",
    "   '<span class=\"go\" data-open=\"'+i+'\" style=\"color:var(--blue);font-size:13px\">打开</span>');",
    " }).join(''):'<div class=\"empty\">选择账号后浏览或搜索文件</div>';",
    " return '<div class=\"card\">'",
    " + '<div class=\"field\"><label>网盘账号</label><select id=\"fs_acc\"><option value=\"\">未选择</option>'+opts+'</select></div>'",
    " + '<div class=\"field\"><label>目录路径</label><input id=\"fs_path\" value=\"'+esc(S.path)+'\" placeholder=\"/\"></div>'",
    " + '<div class=\"field\"><label>搜索文件名</label><input id=\"fs_q\" placeholder=\"可空，留空列目录\"></div>'",
    " + '</div>'",
    " + '<div class=\"btnbar\"><button class=\"btn\" id=\"fs_list\">浏览</button><button class=\"btn sec\" id=\"fs_mkdir\">新建文件夹</button><button class=\"btn sec\" id=\"fs_upload\">上传</button></div>'",
    " + group('文件',rows)",
    " + '<p class=\"note\">文件管理通过统一适配器完成：GitHub 文件源可直接读写仓库；任意网盘接入自建 wenxi / Gopeed 桥接后端后同样可列目录、搜索、上传、重命名与删除。</p>';",
    "}",
    "function fmtSize(n){if(n<1024)return n+' B';if(n<1048576)return (n/1024).toFixed(1)+' KB';return (n/1048576).toFixed(1)+' MB'}",

    // ---------- 收藏 ----------
    "function pFav(){",
    " var inner=S.favs.length?S.favs.map(function(f){return row(ico('star'),f.label,f.path||f.url||'',f.provider||'','<span class=\"go\" data-delfav=\"'+f.id+'\">×</span>')}).join(''):'<div class=\"empty\">还没有收藏</div>';",
    " return group('常用文件与分享',inner)+'<p class=\"note\">在文件列表里点「打开」后可将常用文件或分享加入收藏。</p>';",
    "}",

    // ---------- 关于 ----------
    "function pAbout(){",
    " return group('服务状态',row(ico('info'),'Worker','版本 v'+WX.version,'正常')+row(ico('link'),'解析路由','/d · /api/parse · /api/fs','免密码')+row(ico('person'),'管理界面','/ · /api/admin','需要密码'))",
    " + group('说明',",
    "   row(ico('info'),'实时解析','每次访问直链都会重新向网盘解析，不缓存过期地址')",
    "   + row(ico('info'),'登录信息','D1 存储，凭据 AES-GCM 加密')",
    "   + row(ico('info'),'桥接后端',WX.bridge?'已配置':'未配置 GOPEED_BRIDGE_URL'))",
    " + '<p class=\"note\">本项目架构灵感来自 z7786/wenxi，采用 AGPL-3.0-or-later。网盘名称与标识归对应服务所有，本项目并非网盘官方客户端。</p>'",
    " + '<p class=\"note\">请仅用于你拥有或已获授权的文件；遵守各平台服务条款与所在地法规。</p>';",
    "}",

    // ---------- 渲染 ----------
    "function render(){",
    " var f={link:pLink,accounts:pAccounts,files:pFiles,favorites:pFav,about:pAbout}[S.tab];",
    " $('panels').innerHTML=f();",
    " Array.prototype.forEach.call(document.querySelectorAll('#seg button'),function(b){b.classList.toggle('on',b.dataset.tab===S.tab)});",
    " bind();",
    "}",
    "function refresh(){return Promise.all([api('/api/admin/accounts'),api('/api/admin/favorites'),api('/api/admin/links')]).then(function(r){S.accounts=r[0].items||[];S.favs=r[1].items||[];S.links=r[2].items||[];if(!S.account&&S.accounts.length)S.account=S.accounts[0].id;render()}).catch(function(e){toast(e.message)})}",
    "function sheet(html){$('sheetBody').innerHTML=html;$('sheet').classList.add('on')}",
    "function closeSheet(){$('sheet').classList.remove('on')}",

    // ---------- 事件 ----------
    "function bind(){",
    " Array.prototype.forEach.call(document.querySelectorAll('#seg button'),function(b){b.onclick=function(){S.tab=b.dataset.tab;render()}});",
    " if($('lk_gen'))$('lk_gen').onclick=function(){",
    "  var u=$('lk_url').value.trim();if(!u){toast('请先填写分享链接');return}",
    "  var q=['u='+b64(u)];if($('lk_pwd').value)q.push('p='+encodeURIComponent($('lk_pwd').value));",
    "  if($('lk_acc').value)q.push('account='+encodeURIComponent($('lk_acc').value));",
    "  q.push('provider='+encodeURIComponent($('lk_provider').value),'mode='+encodeURIComponent($('lk_mode').value));",
    "  if($('lk_name').value)q.push('f='+encodeURIComponent($('lk_name').value));",
    "  if($('lk_dl').checked)q.push('download=1');",
    "  $('lk_out').textContent=location.origin+'/d?'+q.join('&');",
    " };",
    " if($('lk_save'))$('lk_save').onclick=function(){var u=$('lk_url').value.trim(),out=$('lk_out').textContent;if(!u||out.indexOf('/d?')<0){toast('请先生成直链');return}",
    "  api('/api/admin/links',{method:'POST',body:JSON.stringify({label:$('lk_name').value||u.slice(0,60),target:out,pwd:$('lk_pwd').value,accountId:$('lk_acc').value,provider:$('lk_provider').value,mode:$('lk_mode').value})}).then(function(){toast('已保存');refresh()}).catch(function(e){toast(e.message)})};",
    " Array.prototype.forEach.call(document.querySelectorAll('[data-dellink]'),function(e){e.onclick=function(){api('/api/admin/links/'+e.dataset.dellink,{method:'DELETE'}).then(refresh)}});",
    " Array.prototype.forEach.call(document.querySelectorAll('[data-delfav]'),function(e){e.onclick=function(){api('/api/admin/favorites/'+e.dataset.delfav,{method:'DELETE'}).then(refresh)}});",
    " if($('acc_add'))$('acc_add').onclick=function(){editAcc(null)};",
    " Array.prototype.forEach.call(document.querySelectorAll('[data-editacc]'),function(e){e.onclick=function(){editAcc(S.accounts.filter(function(a){return a.id===e.dataset.editacc})[0])}});",
    " if($('fs_acc'))$('fs_acc').onchange=function(){S.account=this.value;S.path='';S.entries=[];render()};",
    " if($('fs_list'))$('fs_list').onclick=function(){loadFiles()};",
    " if($('fs_mkdir'))$('fs_mkdir').onclick=function(){var n=prompt('新文件夹名称');if(n)fsOp({op:'mkdir',path:join(S.path,n)}).then(function(){toast('已创建');loadFiles()}).catch(function(e){toast(e.message)})};",
    " if($('fs_upload'))$('fs_upload').onclick=function(){var i=document.createElement('input');i.type='file';i.onchange=function(){var f=i.files[0];if(!f)return;var r=new FileReader();r.onload=function(){var data=r.result.split(',')[1];fsOp({op:'put',path:join(S.path,f.name),content:data}).then(function(){toast('已上传');loadFiles()}).catch(function(e){toast(e.message)})};r.readAsDataURL(f)};i.click()};",
    " Array.prototype.forEach.call(document.querySelectorAll('[data-open]'),function(e){e.onclick=function(){openEntry(S.entries[+e.dataset.open])}});",
    " if($('logout'))$('logout').onclick=function(){fetch('/api/admin/logout',{method:'POST'}).then(function(){location.href='/'})};",
    " bindSheet();",
    "}",
    "function bindSheet(){",
    " if($('acc_save'))$('acc_save').onclick=saveAcc;",
    " if($('acc_del'))$('acc_del').onclick=function(){var id=$('acc_id').value;if(!id)return;api('/api/admin/accounts/'+id,{method:'DELETE'}).then(function(){closeSheet();refresh()})};",
    " if($('acc_cancel'))$('acc_cancel').onclick=closeSheet;",
    "}",
    "function join(p,n){return (p||'/').replace(/\\/$/,'')+'/'+n}",

    "function editAcc(a){",
    " var pOpts=WX.providers.filter(function(p){return p[0]!=='auto'}).map(function(p){return '<option value=\"'+p[0]+'\"'+((a&&a.provider===p[0])?' selected':'')+'>'+esc(p[1])+'</option>'}).join('');",
    " var cfg=(a&&a.config)||{},cr=(a&&a.credentials)||{};",
    " sheet('<h2>'+(a?'编辑账号':'添加账号')+'</h2><p class=\"note\">凭据以 AES-GCM 加密后写入 D1，列表只显示掩码。编辑时留空表示保持原有登录信息。</p><div class=\"hr\"></div>'",
    " + '<div class=\"card\">'",
    " + '<input type=\"hidden\" id=\"acc_id\" value=\"'+esc(a?a.id:'')+'\">'",
    " + '<div class=\"field\"><label>网盘类型</label><select id=\"acc_provider\">'+pOpts+'</select></div>'",
    " + '<div class=\"field\"><label>自定义名称</label><input id=\"acc_label\" value=\"'+esc(a?a.label:'')+'\" placeholder=\"例如：我的主账号\"></div>'",
    " + '<div class=\"field\"><label>入口 / API 地址</label><input id=\"acc_base\" value=\"'+esc(a?a.baseUrl:'')+'\" placeholder=\"可空，bridge 模式填后端地址\"></div>'",
    " + '<div class=\"field\"><label>Cookie</label><textarea id=\"acc_cookie\" placeholder=\"登录态 Cookie\"></textarea></div>'",
    " + '<div class=\"field\"><label>Token / 口令</label><input id=\"acc_token\" placeholder=\"GitHub PAT、网盘口令等\"></div>'",
    " + '<div class=\"field\"><label>额外请求头（JSON）</label><textarea id=\"acc_headers\" placeholder=\"{}\"></textarea></div>'",
    " + '<div class=\"field\"><label>根路径</label><input id=\"acc_root\" value=\"'+esc(cfg.root_path||'')+'\" placeholder=\"/\"></div>'",
    " + '<div class=\"field\"><label>排序序号</label><input id=\"acc_sort\" type=\"number\" value=\"'+esc(cfg.sort_order||0)+'\"></div>'",
    " + '<div class=\"switchrow\"><span>启用此账号</span><input type=\"checkbox\" id=\"acc_active\"'+(!a||a.active?' checked':'')+'></div>'",
    " + '<div class=\"switchrow\"><span>在列表中隐藏</span><input type=\"checkbox\" id=\"acc_hidden\"'+(cfg.hidden?' checked':'')+'></div>'",
    " + '</div>'",
    " + '<div class=\"btnbar\"><button class=\"btn\" id=\"acc_save\">保存</button><button class=\"btn sec\" id=\"acc_cancel\">取消</button></div>'",
    " + (a?'<button class=\"btn danger\" id=\"acc_del\">删除此账号</button>':''));",
    "}",
    "function saveAcc(){",
    " var headers={};try{if($('acc_headers').value.trim())headers=JSON.parse($('acc_headers').value)}catch(e){toast('请求头 JSON 不合法');return}",
    " var creds={};if($('acc_cookie').value.trim())creds.cookie=$('acc_cookie').value.trim();if($('acc_token').value.trim())creds.token=$('acc_token').value.trim();if(Object.keys(headers).length)creds.headers=headers;",
    " var body={id:$('acc_id').value||undefined,provider:$('acc_provider').value,label:$('acc_label').value.trim()||'未命名账号',",
    "  baseUrl:$('acc_base').value.trim(),credentials:creds,active:$('acc_active').checked,",
    "  config:{root_path:$('acc_root').value.trim(),sort_order:+$('acc_sort').value||0,hidden:$('acc_hidden').checked}};",
    " api('/api/admin/accounts',{method:'POST',body:JSON.stringify(body)}).then(function(){closeSheet();toast('已保存');refresh()}).catch(function(e){toast(e.message)});",
    "}",

    "function fsOp(body){return api('/api/fs',{method:'POST',body:JSON.stringify(Object.assign({account:S.account,path:S.path},body))})}",
    "function loadFiles(){",
    " if(!S.account){toast('请先选择网盘账号');return}",
    " var q=$('fs_q').value.trim();S.path=$('fs_path').value.trim()||'/';",
    " api('/api/fs?op='+(q?'search':'list')+'&account='+encodeURIComponent(S.account)+'&path='+encodeURIComponent(S.path)+(q?'&q='+encodeURIComponent(q):''))",
    "  .then(function(j){S.entries=j.items||[];render();if($('fs_path'))$('fs_path').value=S.path;if($('fs_q'))$('fs_q').value=q;toast('已载入 '+S.entries.length+' 项')}).catch(function(e){toast(e.message)});",
    "}",
    "function openEntry(f){",
    " if(!f)return;",
    " if(f.type==='dir'){S.path=f.path||join(S.path,f.name);render();if($('fs_path'))$('fs_path').value=S.path;loadFiles();return}",
    " var target=f.url||join(S.path,f.name);",
    " var link=location.origin+'/d?u='+b64(target)+'&account='+encodeURIComponent(S.account)+'&f='+encodeURIComponent(f.name);",
    " sheet('<h2>'+esc(f.name)+'</h2><p class=\"note\">'+esc(f.path||'')+'</p><div class=\"hr\"></div>'",
    "  + '<div class=\"out\">'+esc(link)+'</div>'",
    "  + '<div class=\"btnbar\"><a class=\"btn\" href=\"'+esc(link)+'\" target=\"_blank\" rel=\"noopener\">打开</a><button class=\"btn sec\" id=\"fs_fav\">收藏</button><button class=\"btn sec\" id=\"fs_rename\">重命名</button></div>'",
    "  + '<button class=\"btn danger\" id=\"fs_del\">删除文件</button>');",
    " $('fs_fav').onclick=function(){api('/api/admin/favorites',{method:'POST',body:JSON.stringify({accountId:S.account,label:f.name,path:f.path,url:f.url,provider:f.provider})}).then(function(){closeSheet();toast('已收藏');refresh()}).catch(function(e){toast(e.message)})};",
    " $('fs_rename').onclick=function(){var n=prompt('新名称',f.name);if(!n)return;fsOp({op:'rename',path:f.path||join(S.path,f.name),to:join(S.path,n)}).then(function(){closeSheet();toast('已重命名');loadFiles()}).catch(function(e){toast(e.message)})};",
    " $('fs_del').onclick=function(){if(!confirm('确认删除？此操作不可撤销'))return;fsOp({op:'delete',path:f.path||join(S.path,f.name)}).then(function(){closeSheet();toast('已删除');loadFiles()}).catch(function(e){toast(e.message)})};",
    "}",
    "$('sheet').addEventListener('click',function(e){if(e.target===this)closeSheet()});",
    "refresh();",
    '</' + 'script>',
  ].join('');

  return new Response(shell('文析', '实时解析 · 云盘管理 · v' + VERSION, body, { script }), {
    status: 200,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
  });
}
