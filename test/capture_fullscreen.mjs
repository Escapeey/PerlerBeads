/* capture_fullscreen.mjs — 校验全屏预览（v0.4.0）：顶栏入口按钮、进入后隐藏界面 chrome 且预览铺满视口、
 *   右上角浮动退出按钮、退出后恢复；浏览器侧退出（fullscreenchange）与无原生全屏时的 Esc 同步退出；
 *   窄屏顶栏不横向溢出（<380px 隐藏版本徽章）。
 *   并留证 docs/analysis/shots/fullscreen_{desktop_2d,desktop_3d,mobile_2d}.png（desktop_3d 为 3D 画布 snapshotPNG，其余为视口截图）。
 * 前置: node tools/serve.mjs 8766 + chrome --headless=new --remote-debugging-port=9222 (SwiftShader)
 * 运行: node test/capture_fullscreen.mjs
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
// 真实鼠标事件点击（requestFullscreen 需要用户手势；脚本触发的 click 会被浏览器拒绝）
async function click(selector) {
  const pt = JSON.parse(await evalJSON(`JSON.stringify((() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })())`));
  await c.send("Input.dispatchMouseEvent", { type: "mousePressed", x: pt.x, y: pt.y, button: "left", clickCount: 1 });
  await c.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: pt.x, y: pt.y, button: "left", clickCount: 1 });
  await sleep(600);
}
async function shot(name) {
  await sleep(300);
  const s = await c.send("Page.captureScreenshot", { format: "png" }, 60000);
  fs.writeFileSync(path.join(OUT, name), Buffer.from(s.data, "base64"));
  console.log("saved", name);
}
// 3D 留证：直接读 WebGL 画布（snapshotPNG），不截整页——无头 Chrome 下含 WebGL 的整页截图会偶发卡死
async function shot3dCanvas(name) {
  const dataUrl = await evalJSON(`window.BeadApp.viewer.snapshotPNG()`);
  fs.writeFileSync(path.join(OUT, name), Buffer.from(dataUrl.split(",")[1], "base64"));
  console.log("saved", name, "(3D canvas)");
}

const fsState = () => evalJSON(`JSON.stringify((() => {
  const q = (s) => document.querySelector(s);
  const disp = (s) => { const el = q(s); return el ? getComputedStyle(el).display : null; };
  const rect = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, w: r.width, h: r.height }; };
  const btn = q('#fullscreenBtn'), exit = q('#fullscreenExit'), wrap = q('.canvas-wrap'), cv = q('#preview');
  const view3d = q('#view3d canvas');
  return {
    vw: innerWidth, vh: innerHeight, docW: document.documentElement.scrollWidth, dpr: devicePixelRatio,
    fs: document.documentElement.classList.contains('fs'),
    native: !!(document.fullscreenElement || document.webkitFullscreenElement),
    topbar: disp('.topbar'), controls: disp('.controls'), head: disp('.output-head'), foot: disp('.foot'), badge: disp('.badge'),
    wrap: rect(wrap),
    exitHidden: exit.hidden, exit: rect(exit), exitLabel: exit.getAttribute('aria-label'), exitTitle: exit.getAttribute('title'),
    canvas: [cv.width, cv.height], view3d: view3d ? [view3d.width, view3d.height] : null,
    btnLabel: btn.getAttribute('aria-label'), btnTitle: btn.getAttribute('title'), btnIcon: !!btn.querySelector('svg'), btn: rect(btn),
    theme: rect(q('#themeToggle')),
  };
})())`);
const near = (a, b, tol = 1) => Math.abs(a - b) <= tol;
function checkEntered(label, s, exitSize) {
  check(`${label}: fs class on`, s.fs === true);
  check(`${label}: chrome hidden`, s.topbar === "none" && s.controls === "none" && s.head === "none" && s.foot === "none",
    `topbar=${s.topbar} controls=${s.controls} head=${s.head} foot=${s.foot}`);
  check(`${label}: preview fills viewport`, near(s.wrap.left, 0) && near(s.wrap.top, 0) && near(s.wrap.right, s.vw) && near(s.wrap.bottom, s.vh),
    `wrap=${Math.round(s.wrap.left)},${Math.round(s.wrap.top)}-${Math.round(s.wrap.right)},${Math.round(s.wrap.bottom)} vp=${s.vw}x${s.vh}`);
  check(`${label}: exit button visible top-right`, s.exitHidden === false && near(s.exit.w, exitSize) && near(s.exit.h, exitSize) && near(s.exit.right, s.vw - 12) && near(s.exit.top, 12),
    `exit=${Math.round(s.exit.w)}x${Math.round(s.exit.h)} right=${Math.round(s.exit.right)} top=${Math.round(s.exit.top)}`);
  check(`${label}: exit aria-label/title`, s.exitLabel === "退出全屏" && s.exitTitle === "退出全屏", `${s.exitLabel} / ${s.exitTitle}`);
}
function checkExited(label, s) {
  check(`${label}: fs class off`, s.fs === false);
  check(`${label}: chrome back`, s.topbar === "flex" && s.controls !== "none" && s.head !== "none" && s.foot !== "none" && s.exitHidden === true,
    `topbar=${s.topbar} controls=${s.controls} head=${s.head} foot=${s.foot} exitHidden=${s.exitHidden}`);
}

try {
  await setViewport(1440, 900);
  const loaded = c.waitEvent("Page.loadEventFired");
  await c.send("Page.navigate", { url: SITE + "?preset=DeepSeek&density=6" });
  await loaded;
  await evalJSON(`localStorage.setItem('perlerbeads-theme','light')`);
  // 页面已按旧值初始化主题：若当前是深色就切回浅色，保证截图与其它留证一致
  await evalJSON(`(() => { if (document.documentElement.classList.contains('dark')) document.getElementById('themeToggle').click(); })()`);
  await evalJSON(`Promise.all([...document.images].map((i) => i.decode().catch(() => {})))`, true);
  await sleep(1500);

  // 1) 入口按钮：顶栏右侧、主题切换左边，与主题按钮同尺寸
  let s = JSON.parse(await fsState());
  check("entry button in topbar left of theme toggle", s.btn.right <= s.theme.left && s.btn.w === 32 && s.btn.h === 32 && near(s.btn.top, s.theme.top),
    `btn=${Math.round(s.btn.w)}x${Math.round(s.btn.h)} right=${Math.round(s.btn.right)} theme.left=${Math.round(s.theme.left)}`);
  check("entry aria-label/title/icon", s.btnLabel === "进入全屏" && s.btnTitle === "全屏显示" && s.btnIcon === true, `${s.btnLabel} / ${s.btnTitle} / icon=${s.btnIcon}`);
  check("initially not fullscreen", s.fs === false && s.exitHidden === true, `fs=${s.fs} exitHidden=${s.exitHidden}`);

  // 2) 进入：chrome 隐藏、预览铺满、退出按钮浮动；2D 画布按铺满后的尺寸重绘
  await click("#fullscreenBtn");
  s = JSON.parse(await fsState());
  console.log("native fullscreen in headless:", s.native);
  checkEntered("desktop 2d enter", s, 32);
  check("desktop 2d: canvas redrawn to viewport", near(s.canvas[0], s.vw * s.dpr) && near(s.canvas[1], s.vh * s.dpr), `canvas=${s.canvas} vp=${s.vw}x${s.vh}@${s.dpr}`);
  await shot("fullscreen_desktop_2d.png");

  // 3) 退出按钮：恢复
  await click("#fullscreenExit");
  s = JSON.parse(await fsState());
  checkExited("desktop 2d exit button", s);
  check("desktop 2d: preview no longer fills viewport", s.wrap.w < s.vw - 100, `wrap.w=${Math.round(s.wrap.w)} vw=${s.vw}`);

  // 4) 浏览器侧退出（fullscreenchange）：原生全屏下调用 exitFullscreen；无原生全屏时派发事件模拟
  await click("#fullscreenBtn");
  s = JSON.parse(await fsState());
  const wasNative = s.native;
  await evalJSON(wasNative ? `document.exitFullscreen()` : `document.dispatchEvent(new Event('fullscreenchange'))`);
  await sleep(600);
  s = JSON.parse(await fsState());
  checkExited(wasNative ? "desktop 2d browser exit (native)" : "desktop 2d fullscreenchange (no native api)", s);

  // 5) 无原生全屏（iPhone Safari 的情形）：页面内铺满生效，Esc 退出
  await evalJSON(`(() => { window.__rfs = Element.prototype.requestFullscreen; delete Element.prototype.requestFullscreen; })()`);
  await click("#fullscreenBtn");
  s = JSON.parse(await fsState());
  check("no-api fallback: fills viewport without native fullscreen", s.fs === true && s.native === false && near(s.wrap.right, s.vw) && near(s.wrap.bottom, s.vh), `fs=${s.fs} native=${s.native}`);
  await evalJSON(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
  await sleep(400);
  s = JSON.parse(await fsState());
  checkExited("no-api fallback: Esc", s);
  await evalJSON(`Element.prototype.requestFullscreen = window.__rfs`);

  // 6) 3D 视图下全屏：渲染器按铺满后的尺寸重建一帧
  // 首次进入 3D 要建 WebGL 上下文、生成环境贴图并编译着色器，软件渲染下是同步阻塞的：给足超时
  await evalJSON(`document.querySelector('[data-view="3d"]').click()`, false, 120000);
  await sleep(1500);
  await evalJSON(`window.BeadApp.viewer.setActive(false)`);
  await sleep(200);
  await click("#fullscreenBtn");
  await sleep(400);
  s = JSON.parse(await fsState());
  checkEntered("desktop 3d enter", s, 32);
  check("desktop 3d: renderer sized to viewport", !!s.view3d && near(s.view3d[0], s.vw * s.dpr) && near(s.view3d[1], s.vh * s.dpr), `view3d=${s.view3d} vp=${s.vw}x${s.vh}@${s.dpr}`);
  await shot3dCanvas("fullscreen_desktop_3d.png");
  await click("#fullscreenExit");
  s = JSON.parse(await fsState());
  checkExited("desktop 3d exit", s);

  // 7) 手机 390：顶栏不溢出、徽章可见；全屏铺满；退出按钮 40px
  await evalJSON(`document.querySelector('[data-view="2d"]').click()`);
  await setViewport(390, 844); await sleep(600);
  s = JSON.parse(await fsState());
  check("390: topbar no horizontal overflow, badge visible", s.docW <= s.vw && s.badge !== "none", `docW=${s.docW} badge=${s.badge}`);
  await click("#fullscreenBtn");
  s = JSON.parse(await fsState());
  checkEntered("390 2d enter", s, 40);
  await shot("fullscreen_mobile_2d.png");
  await click("#fullscreenExit");
  s = JSON.parse(await fsState());
  checkExited("390 2d exit", s);

  // 8) 更窄的手机：徽章隐藏、顶栏不溢出
  for (const w of [360, 320]) {
    await setViewport(w, 800); await sleep(500);
    s = JSON.parse(await fsState());
    check(`${w}: badge hidden, no horizontal overflow`, s.badge === "none" && s.docW <= s.vw, `badge=${s.badge} docW=${s.docW}`);
  }

  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} finally {
  c.close();
  // 关闭标签页：3D 视图的渲染循环在无头 Chrome 下会一直占着软件渲染
  await fetch(`http://localhost:${PORT}/json/close/${tab.id}`).catch(() => {});
}
console.log(fail === 0 ? "ALL PASS" : `${fail} FAIL`);
process.exit(fail === 0 ? 0 : 1);
