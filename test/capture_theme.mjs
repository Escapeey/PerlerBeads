/* capture_theme.mjs — 校验奶油乳胶拟物主题（对齐 HoloSticker）：浅色默认 / 深色切换 / D 快捷键 / 持久化。
 * 前置: node tools/serve.mjs 8766 + chrome --remote-debugging-port=9222 (SwiftShader)
 * 运行: node test/capture_theme.mjs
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
    close: () => ws.close(),
  };
}

const tab = await newTab("about:blank");
const c = connect(tab.webSocketDebuggerUrl);
await c.open;
await c.send("Page.enable"); await c.send("Runtime.enable");
await c.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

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
  await sleep(2500);
  for (let i = 0; i < 25; i++) { if ((await evalJSON(`document.readyState`)) === "complete") break; await sleep(200); }
  await sleep(600);
}
const themeState = () => evalJSON(`JSON.stringify({
  dark: document.documentElement.classList.contains('dark'),
  stored: localStorage.getItem('perlerbeads-theme'),
  badge: document.getElementById('versionBadge').textContent,
  footer: document.getElementById('footerVersion').textContent,
  radius: getComputedStyle(document.documentElement).getPropertyValue('--radius').trim(),
  raised: getComputedStyle(document.documentElement).getPropertyValue('--neu-raised').trim().length > 0,
  bg: getComputedStyle(document.body).backgroundColor
})`);

// 确定性起点：写入 light 后刷新，让 initTheme 读取
await c.send("Page.navigate", { url: SITE + "?preset=DeepSeek&density=12&auto=1" });
await c.waitEvent("Page.loadEventFired");
await sleep(2500);
await evalJSON(`localStorage.setItem('perlerbeads-theme','light')`);
await reload();

// 1) 浅色默认 + token 已加载
let s = JSON.parse(await themeState());
check("light default (no .dark)", s.dark === false, JSON.stringify(s));
check("version badge consistent", s.badge === s.footer && /^v\d+\.\d+\.\d+$/.test(s.badge), s.badge);
check("neu tokens loaded (--radius 1rem, --neu-raised)", s.radius === "1rem" && s.raised === true, `radius=${s.radius} raised=${s.raised}`);
check("stored=light", s.stored === "light", s.stored);
await shot("theme_light.png");

// 2) 点击切换 → 深色 + 持久化
await evalJSON(`document.getElementById('themeToggle').click()`);
await sleep(300);
s = JSON.parse(await themeState());
check("toggle -> dark", s.dark === true && s.stored === "dark", JSON.stringify({ dark: s.dark, stored: s.stored }));
await shot("theme_dark.png");

// 3) D 快捷键 → 回到浅色（焦点在 body，非表单控件）
await evalJSON(`document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'d',bubbles:true}))`);
await sleep(300);
s = JSON.parse(await themeState());
check("D key -> light", s.dark === false && s.stored === "light", JSON.stringify({ dark: s.dark, stored: s.stored }));

// 4) 持久化：切深色后刷新，仍为深色
await evalJSON(`document.getElementById('themeToggle').click()`);
await sleep(200);
await reload();
s = JSON.parse(await themeState());
check("persist dark across reload", s.dark === true && s.stored === "dark", JSON.stringify({ dark: s.dark, stored: s.stored }));

// 复原浅色，避免影响后续测试观感
await evalJSON(`localStorage.setItem('perlerbeads-theme','light');document.documentElement.classList.remove('dark')`);

c.close();
console.log(fail === 0 ? "ALL PASS" : `${fail} FAIL`);
process.exit(fail === 0 ? 0 : 1);