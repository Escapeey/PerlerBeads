/*
 * render.js — Canvas 2D 豆粒渲染器。
 * 观感目标（v0.1.1）：两种风格默认都明亮、全彩，便于读图。
 *   metal   风格：明亮金属豆，全彩 + 边缘亮金属环高光 + 极轻暗边（立体感）
 *   plastic 风格：明亮塑料豆，全彩 + 左上高光
 * 注：早期 metal 曾压暗 ×0.35 以复刻 Blender 暗世界参考图，现按需求改为明亮。
 * 豆粒直径/间距 采用 core.gridSpec().beadFill，与 Blender 实例缩放一致。
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.BeadRender = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const BACKGROUNDS = {
    dark: "#565656",      // 对应 Blender 世界灰 (0.05 linear → AgX ≈ #565656)
    light: "#f2efe8",
    transparent: null,
  };

  // 空心豆内孔半径 / 外半径（与 view3d.js HOLE_RATIO 一致；真实拼豆为中空管）
  const HOLE_RATIO = 0.5;

  function makeShadeSprite(style, d, model) {
    const c = document.createElement("canvas");
    c.width = c.height = Math.max(2, Math.round(d));
    const ctx = c.getContext("2d");
    const R = c.width / 2, cx = R, cy = R;
    ctx.clearRect(0, 0, c.width, c.height);

    if (style === "metal") {
      // 明亮金属：全彩底 + 亮金属环高光 + 极轻暗边（保留立体感，不再整体压暗）
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
      g.addColorStop(0.0, "rgba(255,255,255,0.10)");
      g.addColorStop(0.70, "rgba(255,255,255,0.0)");
      g.addColorStop(0.85, "rgba(255,255,255,0.50)");
      g.addColorStop(0.93, "rgba(255,255,255,0.12)");
      g.addColorStop(0.98, "rgba(0,0,0,0.16)");
      g.addColorStop(1.0, "rgba(0,0,0,0.26)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
      const hx = cx - 0.3 * R, hy = cy - 0.35 * R;
      const s = ctx.createRadialGradient(hx, hy, 0, hx, hy, 0.55 * R);
      s.addColorStop(0, "rgba(255,255,255,0.30)");
      s.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = s;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
    } else {
      const hx = cx - 0.3 * R, hy = cy - 0.35 * R;
      const g = ctx.createRadialGradient(hx, hy, 0, hx, hy, 1.25 * R);
      g.addColorStop(0, "rgba(255,255,255,0.55)");
      g.addColorStop(0.35, "rgba(255,255,255,0.12)");
      g.addColorStop(0.7, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
      const rim = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
      rim.addColorStop(0.8, "rgba(0,0,0,0)");
      rim.addColorStop(1, "rgba(0,0,0,0.40)");
      ctx.fillStyle = rim;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.beginPath(); ctx.arc(cx - 0.35 * R, cy - 0.4 * R, 0.16 * R, 0, Math.PI * 2); ctx.fill();
    }

    if (model === "hollow") {
      // 冲出内孔：sprite 为透明底，destination-out 只移除本 sprite 像素 → 孔透出背景（而非页面棋盘格）
      ctx.save();
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "#000"; // 不透明源：destination-out 按源 alpha 擦除，须 alpha=1 才能完全冲净内孔
      ctx.beginPath(); ctx.arc(cx, cy, R * HOLE_RATIO, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      // 内孔边缘轻暗环（管壁内侧阴影，增强空心立体感），仅落在环带上、不覆盖孔
      ctx.strokeStyle = "rgba(0,0,0,0.28)";
      ctx.lineWidth = Math.max(1, R * 0.07);
      ctx.beginPath(); ctx.arc(cx, cy, R * HOLE_RATIO + ctx.lineWidth / 2, 0, Math.PI * 2); ctx.stroke();
    }
    return c;
  }

  /**
   * 渲染到 offscreen canvas 并返回。
   * result: BeadCore.generate 的返回值；opts: { style, background, model, maxPixels }
   *   model: "solid"（实心圆盘，默认）| "hollow"（空心环，内孔透出背景）
   */
  function renderBeads(result, opts) {
    const style = opts.style || "metal";
    const bgKey = opts.background || "dark";
    const model = opts.model === "hollow" ? "hollow" : "solid";
    const hollow = model === "hollow";
    const maxPixels = opts.maxPixels || 24e6;
    const { cols, rows, beadFill } = result.spec;
    let cell = Math.floor(Math.sqrt(maxPixels / (cols * rows)));
    cell = Math.min(24, Math.max(3, cell));
    const W = cols * cell, H = rows * cell;
    const canvas = document.createElement("canvas");
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d");
    const bg = BACKGROUNDS[bgKey];
    if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); }

    const r = (cell * beadFill) / 2;
    const inner = r * HOLE_RATIO;
    const d = r * 2;
    const shade = makeShadeSprite(style, d, model);
    const dark = 1.0; // 两种风格均全彩明亮（v0.1.1：默认都亮）
    const TAU = Math.PI * 2;
    for (const b of result.beads) {
      const x = (b.i + 0.5) * cell;
      const y = (rows - 1 - b.j + 0.5) * cell; // j=0 在底部 → 屏幕顶部为 j=rows-1
      ctx.fillStyle = `rgb(${(b.r * dark) | 0},${(b.g * dark) | 0},${(b.b * dark) | 0})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      if (hollow) {
        // 同心双圆 + evenodd → 只填环带，内孔保留背景（深灰/浅色/透明）
        ctx.arc(x, y, inner, 0, TAU);
        ctx.fill("evenodd");
      } else {
        ctx.fill();
      }
      ctx.drawImage(shade, x - r, y - r, d, d);
    }
    return { canvas, cell, width: W, height: H, model };
  }

  return { BACKGROUNDS, makeShadeSprite, renderBeads };
});