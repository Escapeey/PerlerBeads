/* capture_bright.mjs — 截取 2D/3D × metal/plastic 四种组合，校验「默认都明亮」。
 * 前置: node tools/serve.mjs 8766 + chrome --remote-debugging-port=9222 (SwiftShader)
 * 运行: node test/capture_bright.mjs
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
await c.send("Page.navigate", { url: SITE + "?preset=DeepSeek&density=12&auto=1" });
await c.waitEvent("Page.loadEventFired");
await sleep(2500);

async function evalJSON(expr, awaitPromise = false) {
  const r = await c.send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise });
  if (r.exceptionDetails) throw new Error("eval: " + JSON.stringify(r.exceptionDetails).slice(0, 300));
  return r.result.value;
}
async function state() {
  return evalJSON(`(() => { const a=document.querySelector('#viewToggle .seg-btn.active'); return (a?a.dataset.view:'?')+'/'+document.getElementById('style').value; })()`);
}
async function shot(name) {
  await sleep(800); // 让合成器追上当前帧
  const st = await state();
  const s = await c.send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(path.join(OUT, name), Buffer.from(s.data, "base64"));
  console.log("saved", name, "state=" + st);
}
async function setStyle(style) {
  await evalJSON(`(() => { const el = document.getElementById('style'); el.value='${style}'; el.dispatchEvent(new Event('change')); })()`);
  await sleep(1800);
}

// 2D metal / plastic
await setStyle("metal"); await shot("bright_2d_metal.png");
await setStyle("plastic"); await shot("bright_2d_plastic.png");

// 3D metal / plastic
await setStyle("metal");
await evalJSON(`window.BeadApp.setViewMode('3d')`);
await sleep(4000);
await shot("bright_3d_metal.png");
await setStyle("plastic"); await shot("bright_3d_plastic.png");

c.close();
console.log("DONE");
process.exit(0);