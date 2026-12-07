# 开发者日志 · CHANGELOG

按版本号记录每次改动的时间点、回溯点文件路径、git commit 信息。
回溯纪律：版本号 + git commit + 开发者日志 + 变更文档（详见各版本 `docs/archive/version/vX-Y-Z.md`）。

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