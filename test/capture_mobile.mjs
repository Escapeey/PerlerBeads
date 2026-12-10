/* capture_mobile.mjs — 校验手机视口下的布局（v0.3.5）：单列堆叠、页面随内容滚动、面板不互相遮挡、
 *   无横向溢出、按钮文字不竖排；3D 工具条在预览区内、触屏下显示手势说明。
 *   并留证 docs/analysis/shots/mobile_2d.png（390×844，2x 整页）与 mobile_3d.png（3D 画布，snapshotPNG）。
 * 前置: node tools/serve.mjs 8766 + chrome --headless=new --remote-debugging-port=9222 (SwiftShader)
 * 运行: node test/capture_mobile.mjs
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
    // 每个调用带超时：无头 Chrome + SwiftShader 偶发卡住时快速失败，而不是无限等待
    send(method, params = {}, timeout = 30000) {
      return new Promise((resolve, reject) => {
        const i = ++id;
        const timer = setTimeout(() => { pending.delete(i); reject(new Error("timeout " + method)); }, timeout);
        pending.set(i, { resolve: (v) => { clearTimeout(timer); resolve(v); }, reject: (e) => { clearTimeout(timer); reject(e); } });
        ws.send(JSON.stringify({ id: i, method, params }));
      });
    },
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
const errors = [];
c.events.push = function (...args) { Array.prototype.push.apply(this, args); for (const m of args) { if (m.method === "Runtime.exceptionThrown") errors.push(JSON.stringify(m.params.exceptionDetails).slice(0, 300)); if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push(m.params.args.map((a) => a.value || a.description || "").join(" ").slice(0, 300)); } return this.length; };

const setViewport = (w, h) => c.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 2, mobile: true });
async function evalJSON(expr, awaitPromise = false, timeout = 30000) {
  const r = await c.send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise }, timeout);
  if (r.exceptionDetails) throw new Error("eval: " + JSON.stringify(r.exceptionDetails).slice(0, 300));
  return r.result.value;
}
let fail = 0;
const check = (name, cond, extra) => { console.log((cond ? "PASS " : "FAIL ") + name, extra || ""); if (!cond) fail++; };

// 布局探针：文档宽度、越界元素、面板堆叠、控件是否被裁、按钮是否竖排、3D 工具条位置与提示
const layoutState = () => evalJSON(`JSON.stringify((() => {
  const vw = innerWidth;
  const rect = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top + scrollY, bottom: r.bottom + scrollY, w: r.width, h: r.height }; };
  const q = (s) => document.querySelector(s);
  const over = [];
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    if (r.width && r.height && (r.right > vw + 0.5 || r.left < -0.5)) over.push(el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\\s+/).join('.') : ''));
  }
  const tallButtons = [...document.querySelectorAll('.btn, .seg-btn')].filter((b) => b.getBoundingClientRect().height > 48).map((b) => b.textContent.trim());
  const controls = q('.controls');
  const bar = q('.view3d-bar');
  return {
    vw, docW: document.documentElement.scrollWidth, docH: document.documentElement.scrollHeight,
    over, tallButtons,
    panels: [...document.querySelectorAll('.controls .panel')].map(rect),
    controls: rect(controls), controlsClipped: controls.scrollHeight - controls.clientHeight,
    output: rect(q('.output')), stats: rect(q('.stats')), actions: rect(q('.output-actions')), wrap: rect(q('.canvas-wrap')),
    slotRow: rect(q('.slot .row')),
    bar: bar && bar.offsetParent ? rect(bar) : null,
    hintMouse: bar ? getComputedStyle(q('.view3d-bar .hint-mouse')).display : null,
    hintTouch: bar ? getComputedStyle(q('.view3d-bar .hint-touch')).display : null,
  };
})())`);

async function checkLayout(label, mode) {
  const s = JSON.parse(await layoutState());
  check(`${label} ${mode}: no horizontal overflow`, s.docW <= s.vw && s.over.length === 0, `docW=${s.docW} vw=${s.vw} over=${JSON.stringify(s.over)}`);
  check(`${label} ${mode}: controls not clipped`, s.controlsClipped <= 1, `clipped=${s.controlsClipped}`);
  check(`${label} ${mode}: panels stacked`, s.panels.length === 2 && s.panels[1].top >= s.panels[0].bottom, `panels=${s.panels.map((p) => `${Math.round(p.top)}-${Math.round(p.bottom)}`).join(" ")}`);
  check(`${label} ${mode}: controls above output`, s.controls.bottom <= s.output.top + 0.5, `controls.bottom=${Math.round(s.controls.bottom)} output.top=${Math.round(s.output.top)}`);
  check(`${label} ${mode}: stats above actions`, s.stats.bottom <= s.actions.top + 0.5, `stats.bottom=${Math.round(s.stats.bottom)} actions.top=${Math.round(s.actions.top)}`);
  check(`${label} ${mode}: buttons single-line`, s.tallButtons.length === 0, JSON.stringify(s.tallButtons));
  check(`${label} ${mode}: slot buttons on one row`, s.slotRow.h <= 48, `rowH=${Math.round(s.slotRow.h)}`);
  check(`${label} ${mode}: preview >= 420px`, s.wrap.h >= 420, `h=${Math.round(s.wrap.h)}`);
  if (mode === "3d") {
    check(`${label} 3d: toolbar inside preview`, !!s.bar && s.bar.left >= s.wrap.left - 0.5 && s.bar.right <= s.wrap.right + 0.5 && s.bar.top >= s.wrap.top && s.bar.bottom <= s.wrap.bottom + 0.5,
      s.bar ? `bar=${Math.round(s.bar.left)}-${Math.round(s.bar.right)} / ${Math.round(s.bar.top)}-${Math.round(s.bar.bottom)} wrap=${Math.round(s.wrap.left)}-${Math.round(s.wrap.right)} / ${Math.round(s.wrap.top)}-${Math.round(s.wrap.bottom)}` : "no bar");
    check(`${label} 3d: touch hint shown, mouse hint hidden`, s.hintMouse === "none" && s.hintTouch !== "none", `mouse=${s.hintMouse} touch=${s.hintTouch}`);
  }
  return s;
}
// 整页截图（仅 2D）：把视口高度临时设为整页高度后截视口（不用 captureBeyondViewport，无头 Chrome 下偶发卡住）
async function shotFull(name, w, h, docH) {
  await setViewport(w, docH); await sleep(500);
  const s = await c.send("Page.captureScreenshot", { format: "png" }, 60000);
  fs.writeFileSync(path.join(OUT, name), Buffer.from(s.data, "base64"));
  console.log("saved", name);
  await setViewport(w, h); await sleep(300);
}
// 3D 留证：直接读 WebGL 画布（snapshotPNG），不截整页——无头 Chrome 下含 WebGL 的整页截图会偶发卡死
async function shot3dCanvas(name) {
  const dataUrl = await evalJSON(`window.BeadApp.viewer.snapshotPNG()`);
  fs.writeFileSync(path.join(OUT, name), Buffer.from(dataUrl.split(",")[1], "base64"));
  console.log("saved", name, "(3D canvas)");
}
// 切到 3D 后暂停渲染循环（保留最后一帧）：布局检查不需要持续渲染，
// 软件渲染（SwiftShader）一直跑会让无头 Chrome 偶发无响应。
// 首次进入 3D 要建 WebGL 上下文、生成环境贴图并编译着色器，软件渲染下是同步阻塞的，机器忙时可能很久：给足超时
async function to3dPaused() {
  await evalJSON(`document.querySelector('[data-view="3d"]').click()`, false, 120000);
  await sleep(1500);
  await evalJSON(`window.BeadApp.viewer.setActive(false)`, false, 120000);
  await sleep(200);
}

try {
  await setViewport(390, 844);
  await c.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  const loaded = c.waitEvent("Page.loadEventFired");
  // 密度取 4：布局与密度无关，低密度让无头 Chrome 的软件渲染（SwiftShader）足够快
  await c.send("Page.navigate", { url: SITE + "?preset=DeepSeek&density=4" });
  await loaded;
  await evalJSON(`localStorage.setItem('perlerbeads-theme','light')`);
  await evalJSON(`Promise.all([...document.images].map((i) => i.decode().catch(() => {})))`, true);
  await sleep(1500);

  // 1) 390 宽：2D
  let s = await checkLayout("390", "2d");
  await shotFull("mobile_2d.png", 390, 844, s.docH);

  // 2) 390 宽：3D
  await to3dPaused();
  s = await checkLayout("390", "3d");
  await shot3dCanvas("mobile_3d.png");

  // 3) 360 宽（更窄的安卓机）：2D 与 3D
  await setViewport(360, 800); await sleep(500);
  await evalJSON(`document.querySelector('[data-view="2d"]').click()`);
  await sleep(800);
  await checkLayout("360", "2d");
  await to3dPaused();
  await checkLayout("360", "3d");

  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} finally {
  c.close();
  // 关闭标签页：3D 视图的渲染循环在无头 Chrome 下会一直占着软件渲染
  await fetch(`http://localhost:${PORT}/json/close/${tab.id}`).catch(() => {});
}
console.log(fail === 0 ? "ALL PASS" : `${fail} FAIL`);
process.exit(fail === 0 ? 0 : 1);
