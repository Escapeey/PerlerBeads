/* capture_model.mjs — 校验空心/实心豆粒模型（v0.3.0）：2D 内孔透出背景 / 3D 几何切换 / select 默认实心。
 * 前置: node tools/serve.mjs 8766 + chrome --headless=new --remote-debugging-port=9222 (SwiftShader)
 * 运行: node test/capture_model.mjs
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
const setModel = (m) => evalJSON(`(() => { const el = document.getElementById('model'); el.value = '${m}'; el.dispatchEvent(new Event('change')); return el.value; })()`);

// 起点：2D 默认（实心），DeepSeek density=12
await c.send("Page.navigate", { url: SITE + "?preset=DeepSeek&density=12&auto=1" });
await c.waitEvent("Page.loadEventFired");
await sleep(2500);

// 1) select 存在 + 默认实心 + 徽章版本号一致（与 footer 同源，不硬编码版本）
const ui = JSON.parse(await evalJSON(`JSON.stringify({
  model: document.getElementById('model') ? document.getElementById('model').value : null,
  options: Array.from(document.getElementById('model').options).map(o => o.value),
  badge: document.getElementById('versionBadge').textContent,
  footer: document.getElementById('footerVersion').textContent,
  beads: window.BeadApp && window.BeadApp.result ? window.BeadApp.result.selectedCount : 0
})`));
check("model select default solid", ui.model === "solid", JSON.stringify(ui));
check("model options solid/hollow", ui.options.join(",") === "solid,hollow", ui.options.join(","));
check("version badge consistent", ui.badge === ui.footer && /^v\d+\.\d+\.\d+$/.test(ui.badge), ui.badge);
check("beads generated", ui.beads > 0, "beads=" + ui.beads);

// 2) 2D 像素探针：实心中心不透明；空心中心透明（透出背景）、环带不透明
//    直接对 offscreen renderBeads 取样（透明背景），中心/环带/孔内三点 alpha
const probe = JSON.parse(await evalJSON(`(() => {
  const res = window.BeadApp.result, R = window.BeadRender;
  const b = res.beads[Math.floor(res.beads.length / 2)];
  const rows = res.spec.rows, beadFill = res.spec.beadFill;
  function alphaAt(model, fx, fy) {
    const out = R.renderBeads(res, { style: 'metal', background: 'transparent', model });
    const cell = out.cell, r = (cell * beadFill) / 2;
    const x = (b.i + 0.5) * cell, y = (rows - 1 - b.j + 0.5) * cell;
    const px = Math.round(x + fx * r), py = Math.round(y + fy * r);
    return out.canvas.getContext('2d').getImageData(px, py, 1, 1).data[3];
  }
  return JSON.stringify({
    solidCenter: alphaAt('solid', 0, 0),
    solidEdge: alphaAt('solid', 0.75, 0),
    hollowCenter: alphaAt('hollow', 0, 0),
    hollowHole: alphaAt('hollow', 0.25, 0),
    hollowEdge: alphaAt('hollow', 0.75, 0)
  });
})()`));
check("2D solid center opaque", probe.solidCenter > 0, JSON.stringify(probe));
check("2D solid edge opaque", probe.solidEdge > 0, "edge=" + probe.solidEdge);
check("2D hollow center transparent", probe.hollowCenter === 0, "center=" + probe.hollowCenter);
check("2D hollow hole transparent", probe.hollowHole === 0, "hole=" + probe.hollowHole);
check("2D hollow annulus opaque", probe.hollowEdge > 0, "edge=" + probe.hollowEdge);

// 3) 2D 截图：实心 / 空心
await shot("model_2d_solid.png");
await setModel("hollow"); await sleep(600);
check("select -> hollow", (await evalJSON(`document.getElementById('model').value`)) === "hollow");
await shot("model_2d_hollow.png");

// 4) 切到 3D，校验几何类型 + 顶点数（空心 > 实心）
await evalJSON(`window.BeadApp.setViewMode('3d')`);
await sleep(3500);
await setModel("solid"); await sleep(1500);
const solid3d = JSON.parse(await evalJSON(`(() => { const v = window.BeadApp.viewer; return JSON.stringify({
  model: v.model, type: v.mesh.geometry.type, count: v.mesh.geometry.attributes.position.count
}); })()`));
check("3D solid model", solid3d.model === "solid", JSON.stringify(solid3d));
check("3D solid CylinderGeometry", solid3d.type === "CylinderGeometry", solid3d.type);
await shot("model_3d_solid.png");

await setModel("hollow"); await sleep(1500);
const hollow3d = JSON.parse(await evalJSON(`(() => { const v = window.BeadApp.viewer; return JSON.stringify({
  model: v.model, type: v.mesh.geometry.type, count: v.mesh.geometry.attributes.position.count
}); })()`));
check("3D hollow model", hollow3d.model === "hollow", JSON.stringify(hollow3d));
check("3D hollow ExtrudeGeometry", hollow3d.type === "ExtrudeGeometry", hollow3d.type);
check("3D hollow vertices > solid", hollow3d.count > solid3d.count, `hollow=${hollow3d.count} solid=${solid3d.count}`);
await shot("model_3d_hollow.png");

// 5) URL ?model=hollow 直达（复用同一标签页导航：单 WebGL 上下文，避免 SwiftShader 多上下文争用）
//    导航会销毁旧执行上下文，故用 readyState 轮询而非 waitEvent（events 数组含旧 loadEventFired）
await c.send("Page.navigate", { url: SITE + "?preset=DeepSeek&density=12&model=hollow&auto=1" });
await sleep(2500);
for (let i = 0; i < 30; i++) { let rs = null; try { rs = await evalJSON(`document.readyState`); } catch (e) { /* 上下文重建中 */ } if (rs === "complete") break; await sleep(200); }
await sleep(800);
const urlState = JSON.parse(await evalJSON(`JSON.stringify({
  sel: document.getElementById('model').value,
  hollowCenter: (() => { const res = window.BeadApp.result, R = window.BeadRender, b = res.beads[Math.floor(res.beads.length / 2)], rows = res.spec.rows, bf = res.spec.beadFill;
    const out = R.renderBeads(res, { style: 'metal', background: 'transparent', model: 'hollow' }), cell = out.cell, r = (cell * bf) / 2;
    const x = (b.i + 0.5) * cell, y = (rows - 1 - b.j + 0.5) * cell;
    return out.canvas.getContext('2d').getImageData(Math.round(x), Math.round(y), 1, 1).data[3]; })()
})`));
check("URL model=hollow -> select hollow", urlState.sel === "hollow", JSON.stringify(urlState));
check("URL hollow 2D center transparent", urlState.hollowCenter === 0, "center=" + urlState.hollowCenter);

check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
c.close();
console.log(fail === 0 ? "ALL PASS" : `${fail} FAIL`);
process.exit(fail === 0 ? 0 : 1);