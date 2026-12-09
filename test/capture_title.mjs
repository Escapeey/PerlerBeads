/* capture_title.mjs — 校验左上角标题名牌（v0.3.1）：文本「拼豆生成器」/ 无副标题小字 / 无 logo 圆点 /
 *   琥珀 primary 实心凸起名牌（对齐 HoloSticker：bg-primary + primary-foreground + neu-raised-sm + 大圆角）；
 *   并校验右下角页脚（v0.3.2）：hint 文案「开发者:d00944037」、无「变更文档/开发者日志」字样；
 *   并校验返回主页按钮（v0.3.3）：.brand 内标题左侧 .home-link，href="../"、aria-label「返回主页」、含图标、拟物凸起。
 * 前置: node tools/serve.mjs 8766 + chrome --headless=new --remote-debugging-port=9222 (SwiftShader)
 * 运行: node test/capture_title.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 9222;
const SITE = "http://localhost:8766/";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OUT = path.join(ROOT, "docs", "analysis", "shots");

async function newTab(url) {
  const res = await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(url)}`, { method: "PUT" });
  return res.json();
}
function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let id = 0; const pending = new Map(); const events = []; const waiters = [];
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { const p = pending.get(msg.id); pending.delete(msg.id); msg.error ? p.reject(new Error(JSON.stringify(msg.error))) : p.resolve(msg.result); }
    if (msg.method) { events.push(msg); for (let i = waiters.length - 1; i >= 0; i--) if (waiters[i].method === msg.method) { waiters[i].resolve(msg); waiters.splice(i, 1); } }
  };
  const open = new Promise((r) => (ws.onopen = r));
  return {
    open,
    send(method, params = {}) { return new Promise((resolve, reject) => { const i = ++id; pending.set(i, { resolve, reject }); ws.send(JSON.stringify({ id: i, method, params })); }); },
    waitEvent(method, timeout = 20000) {
      const hit = events.find((e) => e.method === method);
      if (hit) return Promise.resolve(hit);
      return new Promise((res, rej) => { const w = { method, resolve: res }; waiters.push(w); setTimeout(() => rej(new Error("timeout " + method)), timeout); });
    },
    events, close: () => ws.close(),
  };
}

const tab = await newTab("about:blank");
const c = connect(tab.webSocketDebuggerUrl);
await c.open;
await c.send("Page.enable"); await c.send("Runtime.enable");
await c.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
const errors = [];
c.events.push = function (...args) { Array.prototype.push.apply(this, args); for (const m of args) { if (m.method === "Runtime.exceptionThrown") errors.push(JSON.stringify(m.params.exceptionDetails).slice(0, 300)); if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push(m.params.args.map((a) => a.value || a.description || "").join(" ").slice(0, 300)); } return this.length; };

async function evalJSON(expr, awaitPromise = false) {
  const r = await c.send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise });
  if (r.exceptionDetails) throw new Error("eval: " + JSON.stringify(r.exceptionDetails).slice(0, 300));
  return r.result.value;
}
let fail = 0;
const check = (name, cond, extra) => { console.log((cond ? "PASS " : "FAIL ") + name, extra || ""); if (!cond) fail++; };
async function shot(name) {
  await sleep(700);
  const s = await c.send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(path.join(OUT, name), Buffer.from(s.data, "base64"));
  console.log("saved", name);
}
async function reload() {
  try { await evalJSON(`location.reload()`); } catch (e) { /* 上下文随刷新销毁，忽略 */ }
  await sleep(2000);
  for (let i = 0; i < 25; i++) { let rs = null; try { rs = await evalJSON(`document.readyState`); } catch (e) { /* 重建中 */ } if (rs === "complete") break; await sleep(200); }
  await sleep(600);
}

// 标题名牌探针：文本/副标题/logo/徽章 + 计算样式与 token 比对（probe 元素解析 var() 为同一 used value）
const titleState = () => evalJSON(`JSON.stringify((() => {
  const h = document.querySelector('.brand h1');
  const s = getComputedStyle(h);
  const home = document.querySelector('.brand .home-link');
  const hs = home ? getComputedStyle(home) : null;
  const probeBg = (val) => { const d = document.createElement('div'); d.style.background = val; d.style.position = 'absolute'; document.body.appendChild(d); const r = getComputedStyle(d).backgroundColor; d.remove(); return r; };
  const probeColor = (val) => { const d = document.createElement('div'); d.style.color = val; d.style.position = 'absolute'; document.body.appendChild(d); const r = getComputedStyle(d).color; d.remove(); return r; };
  return {
    h1: h.textContent,
    docTitle: document.title,
    hasSub: !!document.querySelector('.brand .sub'),
    hasLogo: !!document.querySelector('.brand .logo'),
    badge: document.getElementById('versionBadge').textContent,
    footer: document.getElementById('footerVersion').textContent,
    dark: document.documentElement.classList.contains('dark'),
    bg: s.backgroundColor, bgToken: probeBg('var(--primary)'),
    fg: s.color, fgToken: probeColor('var(--primary-foreground)'),
    shadow: s.boxShadow, radius: parseFloat(s.borderRadius) || 0,
    weight: s.fontWeight, padTop: s.paddingTop, padLeft: s.paddingLeft,
    footHint: document.querySelector('.foot .hint').textContent,
    footText: document.querySelector('.foot').textContent,
    homeHref: home ? home.getAttribute('href') : null,
    homeLabel: home ? home.getAttribute('aria-label') : null,
    homeIcon: home ? !!home.querySelector('svg') : false,
    homeFirst: home ? home.parentElement.firstElementChild === home : false,
    homeShadow: hs ? hs.boxShadow : null,
    homeRadius: hs ? (parseFloat(hs.borderRadius) || 0) : 0
  };
})())`);

// 确定性起点：写入 light 后刷新，让 initTheme 读取
await c.send("Page.navigate", { url: SITE + "?preset=DeepSeek&density=12&auto=1" });
await c.waitEvent("Page.loadEventFired");
await sleep(2000);
await evalJSON(`localStorage.setItem('perlerbeads-theme','light')`);
await reload();

// 1) 文本「拼豆生成器」+ 无副标题小字 + 无 logo 圆点 + 徽章 v0.3.1
let t = JSON.parse(await titleState());
check("h1 text 拼豆生成器", t.h1 === "拼豆生成器", t.h1);
check("document.title 拼豆生成器", t.docTitle === "拼豆生成器 · PerlerBeads", t.docTitle);
check("no subtitle .sub", t.hasSub === false, "hasSub=" + t.hasSub);
check("no logo dot", t.hasLogo === false, "hasLogo=" + t.hasLogo);
check("version badge v0.3.3", t.badge === "v0.3.3" && t.badge === t.footer, t.badge);
check("light default", t.dark === false, "dark=" + t.dark);
check("footer hint 开发者:d00944037", t.footHint === "开发者:d00944037", t.footHint);
check("footer no 变更文档/开发者日志", !/变更文档|开发者日志/.test(t.footText), t.footText);

// 1b) 返回主页按钮（v0.3.3）：.brand 内标题左侧、href="../"、aria-label、图标、拟物凸起
check("home-link present", t.homeHref !== null, "href=" + t.homeHref);
check("home-link href ../", t.homeHref === "../", t.homeHref);
check("home-link aria-label 返回主页", t.homeLabel === "返回主页", t.homeLabel);
check("home-link has icon", t.homeIcon === true, "icon=" + t.homeIcon);
check("home-link before h1 (first in .brand)", t.homeFirst === true, "first=" + t.homeFirst);
check("home-link raised shadow", t.homeShadow && t.homeShadow !== "none", t.homeShadow);
check("home-link rounded (>0)", t.homeRadius > 0, "radius=" + t.homeRadius);

// 2) 名牌样式对齐 HoloSticker：bg-primary 实心 + primary-foreground 字 + 凸起阴影 + 大圆角 + semibold + px-3/py-1.5
check("nameplate bg = --primary", t.bg === t.bgToken, JSON.stringify({ bg: t.bg, token: t.bgToken }));
check("nameplate fg = --primary-foreground", t.fg === t.fgToken, JSON.stringify({ fg: t.fg, token: t.fgToken }));
check("nameplate raised shadow", t.shadow && t.shadow !== "none", t.shadow);
check("nameplate rounded (>0)", t.radius > 0, "radius=" + t.radius);
check("nameplate semibold 600", t.weight === "600", t.weight);
check("nameplate padding 6px/12px", t.padTop === "6px" && t.padLeft === "12px", `${t.padTop}/${t.padLeft}`);
await shot("title_light.png");

// 3) 切换深色：名牌仍为 primary 实心（深色 token），字色随 token
await evalJSON(`document.getElementById('themeToggle').click()`);
await sleep(400);
t = JSON.parse(await titleState());
check("toggle -> dark", t.dark === true, "dark=" + t.dark);
check("dark nameplate bg = --primary", t.bg === t.bgToken, JSON.stringify({ bg: t.bg, token: t.bgToken }));
check("dark nameplate fg = --primary-foreground", t.fg === t.fgToken, JSON.stringify({ fg: t.fg, token: t.fgToken }));
await shot("title_dark.png");

check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
c.close();
console.log(fail === 0 ? "ALL PASS" : `${fail} FAIL`);
process.exit(fail === 0 ? 0 : 1);