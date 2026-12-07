/*
 * validate.mjs — 用 Blender《拼豆.blend》节点评估真值交叉验证 js/core.js 的移植精度。
 * 运行: node test/validate.mjs
 * 真值来源: docs/analysis/truth_beads.json + truth_original.raw + truth_silhouette.raw
 *   (由 docs/analysis/reference_and_truth.py 在 Blender 内导出, density=2, Non-Color)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const core = require("../js/core.js");

const A = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "docs", "analysis");
const truth = JSON.parse(fs.readFileSync(path.join(A, "truth_beads.json"), "utf8"));

function loadRaw(name) {
  const meta = JSON.parse(fs.readFileSync(path.join(A, name + ".json"), "utf8"));
  const f32 = new Float32Array(fs.readFileSync(path.join(A, name + ".raw")).buffer);
  // Blender pixels 为底行在前；转成顶行在前的字节 RGBA
  const { width: W, height: H } = meta;
  const data = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) {
    const srcRow = H - 1 - y;
    for (let x = 0; x < W; x++) {
      for (let c = 0; c < 4; c++) {
        data[(y * W + x) * 4 + c] = Math.round(f32[(srcRow * W + x) * 4 + c] * 255);
      }
    }
  }
  return { data, width: W, height: H };
}

const original = loadRaw("truth_original");
const silhouette = loadRaw("truth_silhouette");
const density = truth.density;

const { spec, beads } = core.generate({ original, silhouette, density });
console.log(`grid: cols=${spec.cols} rows=${spec.rows} (truth cols=20 rows=35)`);
if (spec.cols !== 20 || spec.rows !== 35) {
  console.error("FAIL grid spec mismatch");
  process.exit(1);
}

// 真值位置 → 网格索引。圆柱首顶点在 (0,+r)，r=0.05 → center_y = y - 0.05
const sx = spec.spacingX, sy = spec.spacingY;
const truthCells = new Map();
for (const b of truth.beads) {
  const i = Math.round((b.x + spec.sizeX / 2) / sx);
  const j = Math.round((b.y - 0.05 + spec.sizeY / 2) / sy);
  truthCells.set(i + "," + j, b.rgba);
}
const myCells = new Map(beads.map((b) => [b.i + "," + b.j, b]));

// 1) 掩码（选择集合）一致性
let maskMissing = 0, maskExtra = 0;
for (const k of truthCells.keys()) if (!myCells.has(k)) maskMissing++;
for (const k of myCells.keys()) if (!truthCells.has(k)) maskExtra++;
console.log(`mask: truth=${truthCells.size} mine=${myCells.size} missing=${maskMissing} extra=${maskExtra}`);

// 2) 颜色一致性（双线性采样）
let maxErr = 0, sumErr = 0, n = 0, worst = null;
for (const [k, rgba] of truthCells) {
  const mine = myCells.get(k);
  if (!mine) continue;
  const t = [rgba[0] * 255, rgba[1] * 255, rgba[2] * 255];
  const m = [mine.r, mine.g, mine.b];
  for (let c = 0; c < 3; c++) {
    const e = Math.abs(t[c] - m[c]);
    sumErr += e; n++;
    if (e > maxErr) { maxErr = e; worst = { k, t: t[c], m: m[c], c }; }
  }
}
console.log(`color: compared=${n / 3} beads maxErr=${maxErr.toFixed(3)}/255 meanErr=${(sumErr / n).toFixed(4)}/255`);
if (worst) console.log("worst:", JSON.stringify(worst));

const ok = maskMissing === 0 && maskExtra === 0 && maxErr <= 1.5;
console.log(ok ? "PASS: JS port matches Blender node evaluation" : "FAIL");
process.exit(ok ? 0 : 1);