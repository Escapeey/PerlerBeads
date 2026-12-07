/* ui_upload.mjs — 通过 Chrome DevTools Protocol 真实驱动文件上传槽位，验证「用户输入」来源。
 * 前置: node tools/serve.mjs 8765  且  chrome --headless=new --remote-debugging-port=9222
 * 运行: node test/ui_upload.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 9222;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function newTab(url) {
  const res = await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(url)}`, { method: "PUT" });
  return res.json();
}

function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let id = 0;
  const pending = new Map();
  const events = [];
  const waiters = [];
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { const p = pending.get(msg.id); pending.delete(msg.id); msg.error ? p.reject(new Error(JSON.stringify(msg.error))) : p.resolve(msg.result); }
    if (msg.method) { events.push(msg); for (let i = waiters.length - 1; i >= 0; i--) if (waiters[i].method === msg.method) { waiters[i].resolve(msg); waiters.splice(i, 1); } }
  };
  const open = new Promise((r) => (ws.onopen = r));
  return {
    open,
    send(method, params = {}) { return new Promise((resolve, reject) => { const i = ++id; pending.set(i, { resolve, reject }); ws.send(JSON.stringify({ id: i, method, params })); }); },
    waitEvent(method, timeout = 15000) {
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
await c.send("Page.enable"); await c.send("Runtime.enable"); await c.send("DOM.enable");
await c.send("Page.navigate", { url: "http://localhost:8765/" });
await c.waitEvent("Page.loadEventFired");
await sleep(500);

async function setFile(selector, file) {
  const { root } = await c.send("DOM.getDocument", { depth: -1 });
  const { nodeId } = await c.send("DOM.querySelector", { nodeId: root.nodeId, selector });
  if (!nodeId) throw new Error("selector not found " + selector);
  await c.send("DOM.setFileInputFiles", { files: [file], nodeId });
  await sleep(1500);
}
async function evalJSON(expr) {
  const r = await c.send("Runtime.evaluate", { expression: expr, returnByValue: true });
  return r.result.value;
}
const snap = async () => JSON.parse(await evalJSON(`JSON.stringify({orig:document.getElementById('origName').textContent,sil:document.getElementById('silName').textContent,beads:document.getElementById('statBeads').textContent,grid:document.getElementById('gridInfo').textContent})`));

let fail = 0;
const check = (name, cond, extra) => { console.log((cond ? "PASS " : "FAIL ") + name, extra || ""); if (!cond) fail++; };

// 1) 上传原图
await setFile("#origFile", path.join(ROOT, "assets", "presets", "Claude.jpg"));
let s = await snap();
check("upload original sets slot+generates", s.orig.includes("上传") && s.beads !== "—" && !s.beads.startsWith("—"), JSON.stringify(s));
const beadsOrigOnly = s.beads;

// 2) 上传剪影 → 豆数应减少（掩码生效）
await setFile("#silFile", path.join(ROOT, "assets", "presets", "Claude剪影.png"));
s = await snap();
const n = (t) => parseInt(t.replace(/[^\d]/g, "").slice(0, 6), 10);
check("upload silhouette applies mask", s.sil.includes("上传") && s.beads !== beadsOrigOnly, JSON.stringify(s));

// 3) 清除剪影 → 全铺满
await evalJSON(`document.getElementById('clearSil').click()`);
await sleep(1200);
s = await snap();
check("clear silhouette = full grid", s.sil.includes("未设置") && s.beads === beadsOrigOnly, JSON.stringify(s));

// 截图留证
const shot = await c.send("Page.captureScreenshot", { format: "png" });
fs.writeFileSync(path.join(ROOT, "docs", "analysis", "shots", "site_upload.png"), Buffer.from(shot.data, "base64"));
console.log("screenshot saved");
c.close();
console.log(fail === 0 ? "ALL PASS" : `${fail} FAIL`);
process.exit(fail === 0 ? 0 : 1);