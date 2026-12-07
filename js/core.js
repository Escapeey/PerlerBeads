/*
 * core.js — 拼豆生成核心算法（Blender《拼豆.blend》几何节点管线的忠实移植）
 *
 * 对应 Blender 节点链路：
 *   图像信息(原图) → 运算(H/W) → 合并XYZ(1, aspect, 0)
 *     → 矢量运算×密度        → 栅格 Size X/Y
 *     → 运算×10 → 矢量运算   → 栅格 Vertices X/Y   (浮点→整数为截断)
 *   栅格 UV → 图像纹理(原图, Linear)   → 每豆颜色
 *   栅格 UV → 图像纹理(剪影, Linear)   → 颜色渐变(黑0.109→白1) → >0.5 → 选择
 *   选择点 → 实例化圆柱(直径/间距 = 1 - 1/(10*密度)) → 存储 color 属性
 *
 * 纯函数，无 DOM 依赖：浏览器挂到 globalThis.BeadCore，Node 下 module.exports。
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.BeadCore = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // Blender 颜色渐变黑停位置（颜色渐变 stop pos=0.1090909019112587）
  const RAMP_BLACK_POS = 0.1090909019112587;
  // 渐变输出 >0.5 等价于 亮度 > 0.5*(1+blackPos)
  const DEFAULT_THRESHOLD = 0.5 * (1 + RAMP_BLACK_POS); // ≈0.5545454509556294

  /**
   * 网格规格。imgW/imgH 为原图像素尺寸，density 为拼豆密度系数。
   * cols/rows 对应栅格 Vertices X/Y（Blender 浮点→整数截断）。
   */
  function gridSpec(imgW, imgH, density) {
    const aspect = imgH / imgW;
    const cols = Math.max(2, Math.trunc(density * 10));
    const rows = Math.max(2, Math.trunc(density * 10 * aspect));
    return {
      aspect,
      cols,
      rows,
      sizeX: density,
      sizeY: density * aspect,
      // 栅格间距（Blender 单位）
      spacingX: density / (cols - 1),
      spacingY: (density * aspect) / (rows - 1),
      // 豆粒直径 / 间距 = 1 - 1/(10*density)（实例缩放0.05 vs 间距）
      beadFill: 1 - 1 / (10 * density),
    };
  }

  /**
   * 双线性采样（对应图像纹理节点 Linear 插值）。
   * img = { data: Uint8Array|Uint8ClampedArray (RGBA, 第0行=图像顶部), width, height }
   * u,v ∈ [0,1]，v=0 对应图像底部（Blender UV 约定）。
   * 返回 [r,g,b,a]（0..255 浮点）。
   */
  function sampleBilinear(img, u, v) {
    const W = img.width, H = img.height, d = img.data;
    let fx = u * W - 0.5;          // 像素中心坐标 (px+0.5)/W 的逆
    let fy = H - 0.5 - v * H;      // 翻转 Y：UV v=0 → 图像底行
    fx = Math.min(Math.max(fx, 0), W - 1);
    fy = Math.min(Math.max(fy, 0), H - 1);
    const x0 = Math.floor(fx), y0 = Math.floor(fy);
    const x1 = Math.min(x0 + 1, W - 1), y1 = Math.min(y0 + 1, H - 1);
    const tx = fx - x0, ty = fy - y0;
    const i00 = (y0 * W + x0) * 4, i10 = (y0 * W + x1) * 4;
    const i01 = (y1 * W + x0) * 4, i11 = (y1 * W + x1) * 4;
    const out = [0, 0, 0, 0];
    for (let c = 0; c < 4; c++) {
      const top = d[i00 + c] * (1 - tx) + d[i10 + c] * tx;
      const bot = d[i01 + c] * (1 - tx) + d[i11 + c] * tx;
      out[c] = top * (1 - ty) + bot * ty;
    }
    return out;
  }

  /** 剪影选择：亮度 > threshold（等价 Blender 颜色渐变 + GREATER_THAN 0.5）。 */
  function silhouetteSelect(lum01, threshold) {
    return lum01 > threshold;
  }

  /**
   * 生成豆粒列表。
   * original / silhouette: { data, width, height }；silhouette 可为 null（=全铺满）。
   * 返回 { spec, beads: [{ i, j, u, v, r, g, b }], selectedCount, cellCount }
   */
  function generate(opts) {
    const original = opts.original;
    const silhouette = opts.silhouette || null;
    const density = opts.density;
    const threshold = opts.threshold == null ? DEFAULT_THRESHOLD : opts.threshold;
    const spec = gridSpec(original.width, original.height, density);
    const { cols, rows } = spec;
    const beads = [];
    for (let j = 0; j < rows; j++) {
      const v = j / (rows - 1);
      for (let i = 0; i < cols; i++) {
        const u = i / (cols - 1);
        if (silhouette) {
          const s = sampleBilinear(silhouette, u, v);
          const lum = (s[0] + s[1] + s[2]) / 3 / 255;
          if (!silhouetteSelect(lum, threshold)) continue;
        }
        const c = sampleBilinear(original, u, v);
        beads.push({ i, j, u, v, r: c[0], g: c[1], b: c[2] });
      }
    }
    return { spec, beads, selectedCount: beads.length, cellCount: cols * rows };
  }

  return {
    RAMP_BLACK_POS,
    DEFAULT_THRESHOLD,
    gridSpec,
    sampleBilinear,
    silhouetteSelect,
    generate,
  };
});