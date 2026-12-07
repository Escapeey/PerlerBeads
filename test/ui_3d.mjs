/* ui_3d.mjs — 通过 CDP 验证 3D 自由视角：WebGL 初始化、轨道旋转生效、GLB 实例化导出。
 * 前置: node tools/serve.mjs 8766  且  chrome --headless=new --remote-debugging-port=9222 (SwiftShader)
 * 运行: node test/ui_3d.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 9222;
const SITE = "http://localhost:8766/";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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
await c.send("Page.enable"); await c.send("Runtime.enable"); await c.send("DOM.enable");
await c.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
const errors = [];
c.events.push = function (...args) { Array.prototype.push.apply(this, args); for (const m of args) { if (m.method === "Runtime.exceptionThrown") errors.push(JSON.stringify(m.params.exceptionDetails).slice(0, 300)); if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push(m.params.args.map((a) => a.value || a.description || "").join(" ").slice(0, 300)); } return this.length; };

await c.send("Page.navigate", { url: SITE + "?preset=DeepSeek&density=12&view=3d&auto=1" });
await c.waitEvent("Page.loadEventFired");
await sleep(4000); // 等待 three 模块 + WebGL 首帧

async function evalJSON(expr, awaitPromise = false) {
  const r = await c.send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise });
  if (r.exceptionDetails) throw new Error("eval: " + JSON.stringify(r.exceptionDetails).slice(0, 300));
  return r.result.value;
}
let fail = 0;
const check = (name, cond, extra) => { console.log((cond ? "PASS " : "FAIL ") + name, extra || ""); if (!cond) fail++; };

// 1) 3D 视图激活 + WebGL canvas 存在且有尺寸
const info = await evalJSON(`(() => {
  const v = document.getElementById('view3d');
  const cv = v && v.querySelector('canvas');
  const active = document.querySelector('#viewToggle .seg-btn.active');
  return JSON.stringify({
    hidden: v ? v.hidden : null,
    canvas: !!cv, w: cv ? cv.width : 0, h: cv ? cv.height : 0,
    activeView: active ? active.dataset.view : null,
    beads: window.BeadApp && window.BeadApp.result ? window.BeadApp.result.selectedCount : 0,
    hasViewer: !!(window.BeadApp && window.BeadApp.viewer),
    webgl: cv ? !!cv.getContext('webgl2') || !!cv.getContext('webgl') : false
  });
})()`);
const s = JSON.parse(info);
check("3D view active", s.activeView === "3d" && s.hidden === false, JSON.stringify(s));
check("WebGL canvas sized", s.canvas && s.w > 10 && s.h > 10, `${s.w}x${s.h}`);
check("beads generated", s.beads > 0, "beads=" + s.beads);

// 2) 首帧截图
const shot1 = await c.send("Page.captureScreenshot", { format: "png" });
fs.writeFileSync(path.join(ROOT, "docs", "analysis", "shots", "site_3d_metal.png"), Buffer.from(shot1.data, "base64"));

// 3) 轨道旋转：拖拽后画面应变化
const box = await evalJSON(`(() => { const r = document.getElementById('view3d').getBoundingClientRect(); return JSON.stringify({ x: r.x + r.width / 2, y: r.y + r.height / 2 }); })()`);
const { x, y } = JSON.parse(box);
await c.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
for (let k = 1; k <= 8; k++) await c.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: x + k * 18, y: y - k * 6, button: "left" });
await c.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: x + 144, y: y - 48, button: "left", clickCount: 1 });
await sleep(900);
const shot2 = await c.send("Page.captureScreenshot", { format: "png" });
fs.writeFileSync(path.join(ROOT, "docs", "analysis", "shots", "site_3d_orbit.png"), Buffer.from(shot2.data, "base64"));
check("orbit changes view", shot1.data !== shot2.data, "frames differ=" + (shot1.data !== shot2.data));

// 4) GLB 导出（实例化 + 逐豆颜色）
const glb = await evalJSON(`(async () => {
  const b = await window.BeadApp.exportGLB();
  const dv = new DataView(b);
  const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
  const jsonLen = dv.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 20, jsonLen)));
  let bin = ""; const u8 = new Uint8Array(b); for (let i = 0; i < u8.length; i++) bin += String.fromCharCode(u8[i]);
  return JSON.stringify({ bytes: b.byteLength, magic, ext: json.extensionsUsed || [], nodes: (json.nodes || []).length, accessors: (json.accessors || []).length, b64: btoa(bin) });
})()`, true);
const g = JSON.parse(glb);
fs.writeFileSync(path.join(ROOT, "docs", "analysis", "sample_beads.glb"), Buffer.from(g.b64, "base64"));
check("GLB magic glTF", g.magic === "glTF", JSON.stringify(g));
check("GLB instancing extension", (g.ext || []).includes("EXT_mesh_gpu_instancing"), JSON.stringify(g.ext));
check("GLB non-trivial size", g.bytes > 2000, "bytes=" + g.bytes);

// 5) 塑料风格 3D 截图
await evalJSON(`document.getElementById('style').value='plastic'; document.getElementById('style').dispatchEvent(new Event('change'));`);
await sleep(1200);
const shot3 = await c.send("Page.captureScreenshot", { format: "png" });
fs.writeFileSync(path.join(ROOT, "docs", "analysis", "shots", "site_3d_plastic.png"), Buffer.from(shot3.data, "base64"));

check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
console.log("screenshots saved");
c.close();
console.log(fail === 0 ? "ALL PASS" : `${fail} FAIL`);
process.exit(fail === 0 ? 0 : 1);