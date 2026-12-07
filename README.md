# PerlerBeads · 拼豆图生成器

输入**原图 + 剪影图**，设置**拼豆密度系数**，在浏览器中生成拼豆（Perler Beads）图。
算法忠实移植自 Blender 工程 `blender/拼豆.blend` 的几何节点管线，并经 Blender 节点评估真值交叉验证。

当前版本：**v0.0.1**

## 运行

零依赖、纯前端。任选其一：

```bash
# 方式 A：自带静态服务器（推荐）
node tools/serve.mjs 8765
# 打开 http://localhost:8765

# 方式 B：任意静态服务器 / 直接双击 index.html（内置素材需经 http 加载，推荐方式 A）
```

## 使用

1. **图片来源**（两种）：
   - 内置素材：点击缩略图一键载入「原图 + 剪影」（`assets/presets/`，8 组）。
   - 用户输入：分别为「原图 / 剪影图」槽位上传本地图片；剪影可清除（= 全铺满）。
2. **拼豆密度系数**：滑杆 3–40（默认 15，与 Blender 一致）。越大豆粒越密。
3. **渲染风格**：金属质感（Blender 同款暗色金属）/ 明亮塑料；背景深灰 / 浅色 / 透明。
4. **高级**：剪影阈值（默认等价 Blender 颜色渐变 >0.5）。
5. 点击「生成拼豆图」，右侧预览；「下载 PNG」导出全分辨率成品。

URL 参数（分享 / 自动化）：`?preset=DeepSeek&density=15&style=metal&background=dark&auto=1`

## 算法（对应 Blender 节点）

| 步骤 | Blender 节点 | 本实现 (`js/core.js`) |
|---|---|---|
| 宽高比 | 图像信息 → H/W | `gridSpec().aspect` |
| 网格尺寸 | 合并XYZ × 密度 | `sizeX/sizeY` |
| 网格顶点 | ×10（浮点→整数截断） | `cols/rows = trunc(density*10[*aspect])` |
| 每豆颜色 | 图像纹理(原图, Linear) | `sampleBilinear(original,u,v)` |
| 放置掩码 | 图像纹理(剪影)→颜色渐变→>0.5 | `silhouetteSelect(lum, threshold)` |
| 豆粒大小 | 实例缩放 0.05 vs 间距 | `beadFill = 1 - 1/(10*density)` |

验证：`node test/validate.mjs`（与 Blender 真值逐豆比对，掩码 317/317、颜色误差 <0.01/255）。
上传端到端：`node test/ui_upload.mjs`（需先起服务与带 `--remote-debugging-port=9222` 的无头 Chrome）。

## 目录

```
index.html / css/ / js/{core,render,app}.js   站点
assets/presets/                               内置素材（原图+剪影）
tools/serve.mjs                               零依赖静态服务器
test/{validate.mjs,ui_upload.mjs}             算法真值验证 / 上传端到端
docs/analysis/                                Blender 结构 dump、参考渲染、真值、截图
docs/archive/version/v0-0-1.md                变更文档（回溯点）
docs/archive/CHANGELOG.md                     开发者日志（按版本）
```

## 回溯纪律

每次版本更新：版本号 + git commit + 开发者日志 + 变更文档。
变更文档 `docs/archive/version/vX-Y-Z.md` 记录：改动原因 / 改动方案 / 最终改动方案 / 改动结果 / 遗留事项 / 风险点。
开发者日志 `docs/archive/CHANGELOG.md` 按版本记录时间点、回溯点文件路径、git commit 信息。