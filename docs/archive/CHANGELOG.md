# 开发者日志 · CHANGELOG

按版本号记录每次改动的时间点、回溯点文件路径、git commit 信息。
回溯纪律：版本号 + git commit + 开发者日志 + 变更文档（详见各版本 `docs/archive/version/vX-Y-Z.md`）。

---

## v0.1.0 — 3D 自由视角 + GLB 导出

- **时间点**：2026-12-07 21:33 +0800（代码提交）；2026-12-07 21:40 +0800（文档入库）
- **变更文档（回溯点）**：[`docs/archive/version/v0-1-0.md`](version/v0-1-0.md)
  - 含：改动原因 / 改动方案 / 最终改动方案 / 改动结果 / 遗留事项 / 风险点
- **改动摘要**：针对「2D 图太单调」新增 3D 模型功能：Three.js `InstancedMesh` 圆柱重现 Blender 拼豆，
  `OrbitControls` 自由轨道视角（拖拽旋转/滚轮缩放/右键平移，同 Blender），金属/塑料 PBR + IBL；
  2D/3D 分段切换、重置视角/自动旋转、视角截图、`GLTFExporter` 导出 GLB（EXT_mesh_gpu_instancing）。
  Three.js r160 本地化到 `js/vendor/`（离线零外部依赖）；`app.js` 改 ES module。

### 回溯点文件路径

| 类别 | 路径 |
|---|---|
| 3D 核心 | `js/view3d.js`（`BeadViewer`：实例化网格/材质/光照/轨道/导出） |
| 本地化依赖 | `js/vendor/three.module.js`、`js/vendor/addons/{controls/OrbitControls,environments/RoomEnvironment,exporters/GLTFExporter,utils/TextureUtils}.js` |
| 页面/交互 | `index.html`（importmap/2D-3D 切换/工具条/导出按钮）、`css/style.css`、`js/app.js`（module + `window.BeadApp` 钩子） |
| 测试 | `test/ui_3d.mjs`（3D 端到端）、`test/ui_upload.mjs`（端口 8766）、`docs/analysis/verify_glb.py`（Blender 导入校验） |
| 视觉留证 | `docs/analysis/shots/site_3d_metal.png`、`site_3d_orbit.png`、`site_3d_plastic.png` |
| 说明 | `README.md`、`.gitignore`（排除 `docs/analysis/*.glb`） |
| 算法（未改） | `js/core.js`、`js/render.js`（v0.0.1 沿用，回归验证） |

### git commit 信息（本版本 commit 位置总结）

| 序 | 类型 | 短哈希 | 完整哈希 | 说明 |
|---|---|---|---|---|
| H1 | code | `3146441` | `31464410c71cc3475d4b7b8b9213ae1032caa385` | feat: v0.1.0 3D 自由视角 + GLB 导出（view3d+vendor+UI+测试） |
| H2 | docs | `0092f9f` | `0092f9f3249f9e40e7dfa5b601fe2f1f6469a0ea` | docs: v0.1.0 变更文档 + 开发者日志（回溯点） |
| H3 | bookkeeping | 本条记录所在提交 | — | chore: 在 CHANGELOG 回填 H1/H2 哈希，闭合回溯链 |

> 验证结论：`node test/ui_3d.mjs` → ALL PASS（3D 激活、WebGL 1022×724、12,504 豆、轨道旋转生效、
> GLB magic=glTF + EXT_mesh_gpu_instancing 659,388 字节、无页面错误）；
> `docs/analysis/verify_glb.py` 于 Blender 5.2 → 12,504 网格 / 2,450,784 顶点 VERIFY_OK（逐实例颜色未映射，已记录遗留）；
> 回归 `node test/validate.mjs` → PASS（317/317，maxErr 0.005/255）、`node test/ui_upload.mjs` → ALL PASS。

---

## v0.0.1 — 拼豆图生成器（初始版本）

- **时间点**：2026-12-07 21:07:34 +0800（代码提交）；2026-12-07 21:09 +0800（文档入库）
- **变更文档（回溯点）**：[`docs/archive/version/v0-0-1.md`](version/v0-0-1.md)
  - 含：改动原因 / 改动方案 / 最终改动方案 / 改动结果 / 遗留事项 / 风险点
- **改动摘要**：移植 Blender `拼豆.blend` 几何节点管线为纯前端网页；原图+剪影双输入、密度系数、双风格/三背景/阈值、预览与 PNG 下载；内置 8 组素材 + 用户上传双来源。

### 回溯点文件路径

| 类别 | 路径 |
|---|---|
| 结构分析 | `docs/analysis/dump_blend.py`、`docs/analysis/blend_dump.txt` |
| 参考渲染 | `docs/analysis/reference_top.png`、`docs/analysis/reference_camera.png` |
| 真值导出 | `docs/analysis/reference_and_truth.py`、`docs/analysis/truth_beads.json`（`*.raw` 不入库） |
| 算法核心 | `js/core.js` |
| 渲染 | `js/render.js` |
| 页面/交互 | `index.html`、`css/style.css`、`js/app.js` |
| 静态服务器 | `tools/serve.mjs` |
| 验证 | `test/validate.mjs`（算法真值）、`test/ui_upload.mjs`（上传端到端） |
| 视觉留证 | `docs/analysis/shots/site_metal2.png`、`site_plastic.png`、`site_upload.png` |
| 素材 | `assets/presets/`（16 张） |
| 说明 | `README.md`、`.gitignore` |

### git commit 信息（本版本 commit 位置总结）

| 序 | 类型 | 短哈希 | 完整哈希 | 说明 |
|---|---|---|---|---|
| H1 | code | `5ecce3e` | `5ecce3e76b956de7a292ea2aa68d0b69c858df96` | feat: v0.0.1 拼豆图生成器（站点+算法+素材+验证+分析） |
| H2 | docs | `1ed25e7` | `1ed25e73a4aea66321552f518e1d43455718433f` | docs: v0.0.1 变更文档 + 开发者日志（回溯点） |
| H3 | bookkeeping | 本条记录所在提交 | — | chore: 在 CHANGELOG 回填 H2 哈希，闭合回溯链 |

> 验证结论：`node test/validate.mjs` → PASS（掩码 317/317，颜色 maxErr 0.005/255）；
> `node test/ui_upload.mjs` → ALL PASS（上传原图 40,200 → 剪影掩码 21,929 → 清除全铺 40,200）。