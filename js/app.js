/* app.js — 页面交互：双来源图片、密度系数、风格/背景/豆粒模型(实心/空心)/阈值、2D 预览 / 3D 自由视角、PNG/GLB 导出。 */
import { BeadViewer } from "./view3d.js";

(function () {
  "use strict";
  const core = window.BeadCore;
  const render = window.BeadRender;
  const VERSION = "v0.4.0";
  const THEME_KEY = "perlerbeads-theme";

  // thumbPos：缩略图取景覆盖（CSS 默认 object-position: top，顶部对齐保留头部）；
  // 哈基米主体（猫头）偏下，窗口下移对准猫头而非上方场景
  const PRESETS = [
    { id: "Claude", name: "Claude", original: "Claude.jpg", silhouette: "Claude剪影.png" },
    { id: "DeepSeek", name: "DeepSeek", original: "DeepSeek.jpg", silhouette: "DeepSeek剪影.png" },
    { id: "Gemini", name: "Gemini", original: "Gemini.jpg", silhouette: "Gemini剪影.png" },
    { id: "GPT", name: "GPT", original: "GPT.jpg", silhouette: "GPT剪影.png" },
    { id: "Grok", name: "Grok", original: "Grok.jpg", silhouette: "Grok剪影.png" },
    { id: "Kimi", name: "Kimi", original: "Kimi.jpg", silhouette: "Kimi剪影.png" },
    { id: "Qwen", name: "千问", original: "千问.jpg", silhouette: "千问剪影.png" },
    { id: "Hakimi", name: "哈基米", original: "哈基米.png", silhouette: "哈基米剪影.png", thumbPos: "50% 65%" },
  ];
  const ASSET = "assets/presets/";
  const MAX_SAMPLE_SIDE = 4096; // 采样分辨率上限（性能护栏）

  const $ = (id) => document.getElementById(id);
  const state = {
    original: null, silhouette: null,
    originalLabel: "", silhouetteLabel: "",
    density: 15, style: "metal", background: "transparent", model: "solid",
    threshold: core.DEFAULT_THRESHOLD,
    activePreset: null,
    viewMode: "2d",
  };
  let lastRender = null;
  let lastResult = null;
  let viewer = null;
  let debounceTimer = null;
  let autoView3d = false;

  // ---------- 主题（奶油乳胶浅色 / 暖可可深色，对齐 HoloSticker） ----------
  function applyTheme(dark) {
    document.documentElement.classList.toggle("dark", !!dark);
    try { localStorage.setItem(THEME_KEY, dark ? "dark" : "light"); } catch (e) { /* 隐私模式忽略 */ }
    const btn = $("themeToggle");
    if (btn) btn.setAttribute("aria-pressed", String(!!dark));
  }
  function initTheme() {
    let stored = null;
    try { stored = localStorage.getItem(THEME_KEY); } catch (e) { /* ignore */ }
    const dark = stored
      ? stored === "dark"
      : !!(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
    applyTheme(dark);
    const btn = $("themeToggle");
    if (btn) btn.addEventListener("click", () => applyTheme(!document.documentElement.classList.contains("dark")));
    // "D" 快捷键：忽略修饰键/重复，且焦点在表单控件上时不拦截
    document.addEventListener("keydown", (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      // 页面内铺满（无原生全屏）时 Esc 退出；原生全屏下浏览器自己处理并触发 fullscreenchange
      if (e.key === "Escape" && fsRoot.classList.contains("fs") && !nativeFullscreen()) { applyFullscreen(false); return; }
      const t = e.target;
      if (t && t.closest && t.closest("input, textarea, select, button, [role=menu], [role=listbox], [contenteditable]")) return;
      if (e.key && e.key.toLowerCase() === "d") {
        e.preventDefault();
        applyTheme(!document.documentElement.classList.contains("dark"));
      }
    });
  }

  // 滑杆 primary 填充百分比（写入 --fill，供 CSS 轨道渐变；对齐 HoloSticker slider range）
  function paintRange(el) {
    if (!el) return;
    const min = +el.min || 0, max = +el.max || 100, val = +el.value;
    const pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
    el.style.setProperty("--fill", pct.toFixed(2) + "%");
  }

  // ---------- 图片加载 ----------
  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        let w = img.naturalWidth, h = img.naturalHeight;
        const scale = Math.min(1, MAX_SAMPLE_SIDE / Math.max(w, h));
        w = Math.max(1, Math.round(w * scale)); h = Math.max(1, Math.round(h * scale));
        const c = document.createElement("canvas");
        c.width = w; c.height = h;
        const ctx = c.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h).data;
        resolve({ data, width: w, height: h, url: src });
      };
      img.onerror = () => reject(new Error("图片加载失败: " + src));
      img.src = src;
    });
  }

  function setSlot(kind, imgObj, label) {
    if (kind === "original") { state.original = imgObj; state.originalLabel = label; }
    else { state.silhouette = imgObj; state.silhouetteLabel = label; }
    const prev = $(kind === "original" ? "origPreview" : "silPreview");
    const nameEl = $(kind === "original" ? "origName" : "silName");
    if (imgObj) {
      prev.src = imgObj.url; prev.hidden = false;
      nameEl.textContent = label;
    } else {
      prev.hidden = true; prev.removeAttribute("src");
      nameEl.textContent = kind === "silhouette" ? "（未设置 = 全铺满）" : "（未设置）";
    }
  }

  // ---------- 生成 ----------
  function generate() {
    if (!state.original) { showPlaceholder("请选择内置素材或上传原图"); return; }
    updateGridInfo();
    const t0 = performance.now();
    const result = core.generate({
      original: state.original, silhouette: state.silhouette,
      density: state.density, threshold: state.threshold,
    });
    lastResult = result;
    lastRender = render.renderBeads(result, { style: state.style, background: state.background, model: state.model });
    const ms = (performance.now() - t0).toFixed(0);
    const colors = new Set();
    for (const b of result.beads) colors.add(((b.r | 0) << 16) | ((b.g | 0) << 8) | (b.b | 0));
    $("statBeads").textContent = `豆粒 ${result.selectedCount.toLocaleString()} / ${result.cellCount.toLocaleString()}`;
    $("statGrid").textContent = `网格 ${result.spec.cols}×${result.spec.rows}`;
    $("statColors").textContent = `颜色 ${colors.size.toLocaleString()}`;
    $("statTime").textContent = `${ms} ms`;
    $("downloadBtn").disabled = false;
    $("placeholder").hidden = true;

    if (state.viewMode === "3d") {
      if (viewer) viewer.setResult(result, { style: state.style, background: state.background, model: state.model });
      $("preview").hidden = true;
    } else {
      $("preview").hidden = false;
      drawPreview();
    }
    updateActions();
    if (autoView3d) { autoView3d = false; setViewMode("3d"); }
  }

  function showPlaceholder(msg) {
    lastRender = null; lastResult = null;
    $("placeholder").hidden = false;
    $("placeholder").textContent = msg;
    $("preview").hidden = true;
    $("downloadBtn").disabled = true;
    $("statBeads").textContent = $("statGrid").textContent = $("statColors").textContent = $("statTime").textContent = "—";
    updateActions();
  }

  function updateActions() {
    const has = !!lastResult;
    $("exportGlbBtn").disabled = !(has && state.viewMode === "3d");
  }

  function drawPreview() {
    if (!lastRender) return;
    const wrap = $("canvasWrap");
    const canvas = $("preview");
    const dpr = window.devicePixelRatio || 1;
    const cw = wrap.clientWidth, ch = wrap.clientHeight;
    canvas.width = Math.max(1, Math.round(cw * dpr));
    canvas.height = Math.max(1, Math.round(ch * dpr));
    canvas.style.width = cw + "px"; canvas.style.height = ch + "px";
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const { canvas: src, width: W, height: H } = lastRender;
    const scale = Math.min(canvas.width / W, canvas.height / H);
    const dw = W * scale, dh = H * scale;
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    ctx.drawImage(src, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
  }

  function scheduleGenerate() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(generate, 120);
  }

  // ---------- 2D / 3D 视图切换 ----------
  function setViewMode(mode) {
    state.viewMode = mode;
    document.querySelectorAll("#viewToggle .seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.view === mode));
    const is3d = mode === "3d";
    $("exportGlbBtn").hidden = !is3d;
    $("view3dBar").hidden = !is3d;
    if (is3d) {
      $("preview").hidden = true;
      $("view3d").hidden = false;
      if (!viewer) viewer = new BeadViewer($("view3d"));
      viewer.setActive(true);
      viewer.setAutoRotate($("autoRotate").checked);
      if (lastResult) { viewer.setResult(lastResult, { style: state.style, background: state.background, model: state.model }); $("placeholder").hidden = true; }
      else { $("placeholder").hidden = false; }
    } else {
      if (viewer) viewer.setActive(false);
      $("view3d").hidden = true;
      if (lastResult) { $("placeholder").hidden = true; $("preview").hidden = false; drawPreview(); }
      else { $("preview").hidden = true; $("placeholder").hidden = false; }
    }
    updateActions();
  }

  // ---------- 全屏预览 ----------
  // 先切到页面内铺满布局（立即生效），再尝试浏览器 Fullscreen API；
  // API 不存在或被拒（如 iPhone Safari 对非视频元素没有全屏 API）时，留在页面内铺满
  const fsRoot = document.documentElement;
  function nativeFullscreen() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
  function applyFullscreen(on) {
    fsRoot.classList.toggle("fs", on);
    $("fullscreenExit").hidden = !on;
    if (state.viewMode === "2d") drawPreview(); else if (viewer) viewer.resize();
  }
  function toggleFullscreen() {
    if (fsRoot.classList.contains("fs")) {
      applyFullscreen(false);
      if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen();
      else if (document.webkitFullscreenElement && document.webkitExitFullscreen) document.webkitExitFullscreen();
      return;
    }
    applyFullscreen(true);
    try {
      const req = fsRoot.requestFullscreen ? fsRoot.requestFullscreen({ navigationUI: "hide" })
        : fsRoot.webkitRequestFullscreen ? fsRoot.webkitRequestFullscreen() : null;
      if (req && req.catch) req.catch(() => {}); // 被拒：留在页面内铺满
    } catch (e) { /* 同上 */ }
  }
  // 用户用浏览器自身方式退出（Esc、返回手势）时，同步退出页面内布局
  function syncFullscreen() {
    if (!nativeFullscreen() && fsRoot.classList.contains("fs")) applyFullscreen(false);
  }

  // ---------- 素材 / 上传 ----------
  function buildPresets() {
    const grid = $("presetGrid");
    for (const p of PRESETS) {
      const btn = document.createElement("button");
      btn.className = "preset"; btn.dataset.id = p.id; btn.type = "button";
      btn.innerHTML = `<img src="${ASSET + p.original}" alt="${p.name}" loading="lazy"${p.thumbPos ? ` style="object-position:${p.thumbPos}"` : ""}><span>${p.name}</span>`;
      btn.addEventListener("click", () => selectPreset(p));
      grid.appendChild(btn);
    }
  }

  async function selectPreset(p) {
    state.activePreset = p.id;
    document.querySelectorAll(".preset").forEach((el) => el.classList.toggle("active", el.dataset.id === p.id));
    try {
      const [o, s] = await Promise.all([loadImage(ASSET + p.original), loadImage(ASSET + p.silhouette)]);
      setSlot("original", o, p.name + " · 内置");
      setSlot("silhouette", s, p.name + "剪影 · 内置");
      generate();
    } catch (e) { showPlaceholder(e.message); }
  }

  function bindUpload(inputId, kind) {
    $(inputId).addEventListener("change", async (ev) => {
      const file = ev.target.files && ev.target.files[0];
      if (!file) return;
      const url = URL.createObjectURL(file);
      try {
        const img = await loadImage(url);
        setSlot(kind, img, file.name + " · 上传");
        state.activePreset = null;
        document.querySelectorAll(".preset").forEach((el) => el.classList.remove("active"));
        generate();
      } catch (e) { showPlaceholder(e.message); }
    });
  }

  // ---------- 下载 / 导出 ----------
  function triggerDownload(href, filename) {
    const a = document.createElement("a");
    a.href = href; a.download = filename; a.click();
  }
  function baseName() { return `perler-${state.activePreset || "custom"}-d${state.density}-${state.style}-${state.model}`; }

  function download() {
    if (state.viewMode === "3d") {
      if (!viewer || !lastResult) return;
      triggerDownload(viewer.snapshotPNG(), baseName() + "-3d.png");
      return;
    }
    if (!lastRender) return;
    lastRender.canvas.toBlob((blob) => {
      const url = URL.createObjectURL(blob);
      triggerDownload(url, baseName() + ".png");
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    }, "image/png");
  }

  async function exportGlb() {
    if (!viewer || !lastResult) return;
    const btn = $("exportGlbBtn");
    btn.disabled = true; const old = btn.textContent; btn.textContent = "导出中…";
    try {
      const buf = await viewer.exportGLB();
      const blob = new Blob([buf], { type: "model/gltf-binary" });
      const url = URL.createObjectURL(blob);
      triggerDownload(url, baseName() + ".glb");
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch (e) {
      alert("GLB 导出失败：" + (e && e.message ? e.message : e));
    } finally {
      btn.textContent = old; updateActions();
    }
  }

  // ---------- 初始化 ----------
  function init() {
    $("versionBadge").textContent = VERSION;
    $("footerVersion").textContent = VERSION;
    initTheme();
    buildPresets();
    bindUpload("origFile", "original");
    bindUpload("silFile", "silhouette");
    $("clearSil").addEventListener("click", () => { setSlot("silhouette", null, ""); generate(); });
    $("generateBtn").addEventListener("click", generate);
    $("downloadBtn").addEventListener("click", download);
    $("exportGlbBtn").addEventListener("click", exportGlb);
    document.querySelectorAll("#viewToggle .seg-btn").forEach((b) => b.addEventListener("click", () => setViewMode(b.dataset.view)));
    $("resetViewBtn").addEventListener("click", () => viewer && viewer.resetView());
    $("fullscreenBtn").addEventListener("click", toggleFullscreen);
    $("fullscreenExit").addEventListener("click", toggleFullscreen);
    document.addEventListener("fullscreenchange", syncFullscreen);
    document.addEventListener("webkitfullscreenchange", syncFullscreen);
    $("autoRotate").addEventListener("change", (e) => viewer && viewer.setAutoRotate(e.target.checked));

    const density = $("density");
    density.value = state.density;
    $("densityVal").textContent = state.density;
    paintRange(density);
    density.addEventListener("input", () => {
      state.density = +density.value;
      $("densityVal").textContent = state.density;
      paintRange(density);
      updateGridInfo();
      scheduleGenerate();
    });
    $("style").addEventListener("change", (e) => { state.style = e.target.value; scheduleGenerate(); });
    $("background").addEventListener("change", (e) => { state.background = e.target.value; scheduleGenerate(); });
    $("model").addEventListener("change", (e) => { state.model = e.target.value; scheduleGenerate(); });
    const thr = $("threshold");
    thr.value = state.threshold;
    $("thrVal").textContent = (+state.threshold).toFixed(3);
    paintRange(thr);
    thr.addEventListener("input", () => {
      state.threshold = +thr.value;
      $("thrVal").textContent = state.threshold.toFixed(3);
      paintRange(thr);
      scheduleGenerate();
    });
    window.addEventListener("resize", () => { if (state.viewMode === "2d") drawPreview(); });

    // URL 参数（分享 / 自动化）: ?preset=DeepSeek&density=15&style=metal&background=transparent&model=solid&view=3d&auto=1
    const q = new URLSearchParams(location.search);
    if (q.get("density")) { state.density = Math.min(40, Math.max(3, +q.get("density") || 15)); density.value = state.density; $("densityVal").textContent = state.density; paintRange(density); }
    if (q.get("style")) { state.style = q.get("style"); $("style").value = state.style; }
    if (q.get("background")) { state.background = q.get("background"); $("background").value = state.background; }
    if (q.get("model")) { state.model = q.get("model") === "hollow" ? "hollow" : "solid"; $("model").value = state.model; }
    if (q.get("view") === "3d") autoView3d = true;
    // 自动化 / 测试钩子
    window.BeadApp = {
      get result() { return lastResult; },
      get viewer() { return viewer; },
      setViewMode,
      exportGLB: () => (viewer ? viewer.exportGLB() : Promise.reject(new Error("no viewer"))),
    };
    updateGridInfo();
    const presetId = q.get("preset");
    if (presetId) {
      const p = PRESETS.find((x) => x.id === presetId);
      if (p) selectPreset(p);
    } else if (q.get("auto")) {
      selectPreset(PRESETS[1]);
    }
  }

  function updateGridInfo() {
    if (!state.original) { $("gridInfo").textContent = "网格 —"; return; }
    const s = core.gridSpec(state.original.width, state.original.height, state.density);
    $("gridInfo").textContent = `网格 ${s.cols}×${s.rows}（豆间距系数 ${s.beadFill.toFixed(3)}）`;
  }

  document.addEventListener("DOMContentLoaded", init);
})();