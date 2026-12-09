/* capture_thumbs.mjs — 校验内置素材缩略图（预览图）取景：默认顶部对齐裁切（object-position: top，保留人物头部），
 *   哈基米按预设覆盖为 50% 65%（对准猫头主体）；object-fit 仍为 cover、缩略图仍为正方形。
 *   并留证 docs/analysis/shots/preset_thumbs_{light,dark}.png（2x 截取缩略图网格）。
 * 前置: node tools/serve.mjs 8766 + chrome --headless=new --remote-debugging-port=9222 (SwiftShader)
 * 运行: node test/capture_thumbs.mjs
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
  const res = await fetch(`http://localhost:${PORT}/json/new?${encodeURIComponent(url)}`, { method: "PUT" });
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
await c.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false });
const errors = [];
c.events.push = function (...args) { Array.prototype.push.apply(this, args); for (const m of args) { if (m.method === "Runtime.exceptionThrown") errors.push(JSON.stringify(m.params.exceptionDetails).slice(0, 300)); if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push(m.params.args.map((a) => a.value || a.description || "").join(" ").slice(0, 300)); } return this.length; };

async function evalJSON(expr, awaitPromise = false) {
  const r = await c.send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise });
  if (r.exceptionDetails) throw new Error("eval: " + JSON.stringify(r.exceptionDetails).slice(0, 300));
  return r.result.value;
}
let fail = 0;
const check = (name, cond, extra) => { console.log((cond ? "PASS " : "FAIL ") + name, extra || ""); if (!cond) fail++; };

// 缩略图探针：每个预设的 computed object-fit / object-position、是否正方形、图片是否解码完成
const thumbState = () => evalJSON(`JSON.stringify((() => {
  return [...document.querySelectorAll('#presetGrid .preset')].map((b) => {
    const img = b.querySelector('img'); const s = getComputedStyle(img); const r = img.getBoundingClientRect();
    return { id: b.dataset.id, name: b.querySelector('span').textContent, fit: s.objectFit, pos: s.objectPosition, inline: img.style.objectPosition,
      w: Math.round(r.width), h: Math.round(r.height), ok: img.complete && img.naturalWidth > 0, nw: img.naturalWidth, nh: img.naturalHeight };
  });
})())`);
async function shot(name) {
  await sleep(600);
  const clip = JSON.parse(await evalJSON(`JSON.stringify((() => { const r = document.getElementById('presetGrid').getBoundingClientRect(); const m = 14; return { x: r.left + scrollX - m, y: r.top + scrollY - m, width: r.width + 2 * m, height: r.height + 2 * m, scale: 1 }; })())`));
  const s = await c.send("Page.captureScreenshot", { format: "png", clip, captureBeyondViewport: true });
  fs.writeFileSync(path.join(OUT, name), Buffer.from(s.data, "base64"));
  console.log("saved", name);
}

// 确定性起点：写入 light 后加载，等所有缩略图解码完成
await c.send("Page.navigate", { url: SITE });
await c.waitEvent("Page.loadEventFired");
await evalJSON(`localStorage.setItem('perlerbeads-theme','light')`);
await evalJSON(`Promise.all([...document.images].map((i) => i.decode().catch(() => {})))`, true);

// 1) 8 个预设齐全、全部解码成功、缩略图正方形、object-fit 仍为 cover
let t = JSON.parse(await thumbState());
check("8 presets", t.length === 8, "n=" + t.length);
check("all thumbs decoded", t.every((x) => x.ok), t.filter((x) => !x.ok).map((x) => x.id).join(","));
check("thumbs square", t.every((x) => x.w === x.h && x.w > 0), t.map((x) => `${x.id}:${x.w}x${x.h}`).join(" "));
check("object-fit cover", t.every((x) => x.fit === "cover"), t.map((x) => x.fit).join(","));

// 2) 默认顶部对齐（50% 0%）——竖幅立绘溢出方框时保留头部，不再居中裁掉头部
const topIds = ["Claude", "DeepSeek", "Gemini", "GPT", "Grok", "Kimi", "Qwen"];
check("default object-position top (50% 0%)", topIds.every((id) => { const x = t.find((y) => y.id === id); return x && x.pos === "50% 0%" && x.inline === ""; }),
  topIds.map((id) => `${id}:${t.find((y) => y.id === id).pos}`).join(" "));

// 3) 哈基米按预设覆盖取景（对准猫头主体），且覆盖来自 JS 的 thumbPos
const h = t.find((x) => x.id === "Hakimi");
check("Hakimi object-position 50% 65%", h && h.pos === "50% 65%", h ? h.pos : "missing");
check("Hakimi override is inline (thumbPos)", h && h.inline === "50% 65%", h ? h.inline : "missing");
await shot("preset_thumbs_light.png");

// 4) 深色主题下取景不变
await evalJSON(`document.getElementById('themeToggle').click()`);
await sleep(400);
t = JSON.parse(await thumbState());
check("dark: positions unchanged", topIds.every((id) => t.find((y) => y.id === id).pos === "50% 0%") && t.find((y) => y.id === "Hakimi").pos === "50% 65%",
  t.map((x) => `${x.id}:${x.pos}`).join(" "));
await shot("preset_thumbs_dark.png");

check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
c.close();
console.log(fail === 0 ? "ALL PASS" : `${fail} FAIL`);
process.exit(fail === 0 ? 0 : 1);
