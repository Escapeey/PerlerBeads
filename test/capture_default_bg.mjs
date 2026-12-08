/* capture_default_bg.mjs — 校验 2D/3D 默认背景为透明（棋盘格透出）。
 * 前置: node tools/serve.mjs 8766 + chrome --remote-debugging-port=9222 (SwiftShader)
 * 运行: node test/capture_default_bg.mjs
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
// 不带 background 参数 → 用默认
await c.send("Page.navigate", { url: SITE + "?preset=DeepSeek&density=12&auto=1" });
await c.waitEvent("Page.loadEventFired");
await sleep(2500);

async function evalJSON(expr, awaitPromise = false) {
  const r = await c.send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise });
  if (r.exceptionDetails) throw new Error("eval: " + JSON.stringify(r.exceptionDetails).slice(0, 300));
  return r.result.value;
}
let fail = 0;
const check = (name, cond, extra) => { console.log((cond ? "PASS " : "FAIL ") + name, extra || ""); if (!cond) fail++; };
async function shot(name) {
  await sleep(800);
  const s = await c.send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(path.join(OUT, name), Buffer.from(s.data, "base64"));
  console.log("saved", name);
}

// 默认背景应为 transparent（select 值；透明像素由截图目视确认棋盘格透出）
const bg2d = await evalJSON(`document.getElementById('background').value`);
check("2D default background transparent", bg2d === "transparent", "sel=" + bg2d);
await shot("default_bg_2d.png");

// 切 3D，默认背景仍 transparent
await evalJSON(`window.BeadApp.setViewMode('3d')`);
await sleep(4000);
const bg3d = await evalJSON(`(() => {
  const sel = document.getElementById('background').value;
  const v = window.BeadApp.viewer;
  return JSON.stringify({ sel, viewerBg: v ? v.background : null, sceneBg: v && v.scene.background === null });
})()`);
const b3 = JSON.parse(bg3d);
check("3D default background transparent", b3.sel === "transparent" && b3.viewerBg === "transparent" && b3.sceneBg === true, JSON.stringify(b3));
await shot("default_bg_3d.png");

c.close();
console.log(fail === 0 ? "ALL PASS" : `${fail} FAIL`);
process.exit(fail === 0 ? 0 : 1);