# PerlerBeads · 拼豆生成器

输入**原图 + 剪影图**，设置**拼豆密度系数**，在浏览器中生成拼豆（Perler Beads）图。
算法忠实移植自 Blender 工程 `blender/拼豆.blend` 的几何节点管线，并经 Blender 节点评估真值交叉验证。

当前版本：**v0.3.4**（内置素材缩略图顶部对齐取景，露出人物头部；页脚署名改为「开发者:Veyr」；v0.3.3 左上角标题左侧新增「返回主页」图标按钮，相对 `../` 链接到工具导航页 `escapeey.cn/`，子路径安全；v0.3.2 右下角页脚去掉「变更文档/开发者日志」字样；v0.3.1 左上角标题改为「拼豆生成器」琥珀凸起名牌，对齐 HoloSticker，去掉副标题小字；v0.3.0 空心/实心豆粒模型可手动切换；v0.2.0 页面改为奶油乳胶拟物风格；浅色/深色切换 D；v0.1.2 默认背景透明；v0.1.1 两种风格都明亮；v0.1.0 3D 自由视角 + GLB 导出）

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
3. **渲染风格**：明亮金属 / 明亮塑料（v0.1.1 起两种风格、2D/3D 默认都明亮全彩）；背景深灰 / 浅色 / 透明（**v0.1.2 起默认透明**，预览区透出棋盘格）。
   **豆粒模型**：实心 / 空心（**v0.3.0 起，默认实心**；空心为真实中空管——2D 内孔透出所选背景、3D 为圆环截面挤出，可手动切换）。
4. **高级**：剪影阈值（默认等价 Blender 颜色渐变 >0.5）。
5. 点击「生成拼豆图」，右侧预览；「下载 PNG」导出全分辨率成品。
6. **3D 视图**：右上角切换「2D 预览 / 3D 视图」。3D 下用 Three.js 实例化圆柱重现 Blender 拼豆，
   **拖拽旋转 · 滚轮缩放 · 右键平移**自由视角（同 Blender）；可「重置视角 / 自动旋转」，
   「下载 PNG」截取当前视角，「导出 GLB」导出三维模型。
7. **主题**：右上角图标按钮切换浅色 / 深色，或按 **D** 键（焦点在输入控件上时不拦截）；选择记忆到 localStorage。

URL 参数（分享 / 自动化）：`?preset=DeepSeek&density=15&style=metal&background=transparent&model=solid&view=3d&auto=1`（`model=solid|hollow`）

## 缩略图取景 + 页脚署名（v0.3.4）

需求：**「参考 HoloSticker 的预览图，调整一下预览图人物的显示，让人物的头显示出来」** + **「把开发者改为 Veyr」**。
此前内置素材缩略图为方形 `object-fit: cover` 且居中裁切，8 张竖幅立绘的头部全被裁掉。按 HoloSticker v0.10.5 / v0.10.6 的做法修正：

- `css/style.css`：`.preset img` 加 `object-position: top`，溢出方框时保留图片上部（头部）。
- `js/app.js`：`PRESETS` 新增可选 `thumbPos`；哈基米 `50% 65%`（猫头在图片中下部，对准主体而非上方场景）。千问在本仓库素材下帽顶已贴近图片顶部，无需覆盖。
  `VERSION` → v0.3.4。
- `index.html`：页脚右侧 `.hint` → 「开发者:Veyr」；徽章 / footer 版本 → v0.3.4。
- 只改预览取景与文案：缩略图与载入的原图共用同一素材，点击载入与生成结果不变；2D/3D 渲染与算法（`core.js`/`render.js`/`view3d.js`）未改。
- `docs/deploy/site-root-index.html`（导航页参考副本）同步线上 `escapeey.cn/`：名称「灵感工坊」、卡片「全息贴纸生成器」、页脚「开发者:Veyr」。
- 留证：`docs/analysis/shots/preset_thumbs_{light,dark}.png`（`node test/capture_thumbs.mjs`）。

## 返回主页按钮（v0.3.3）

需求：**「给这个网站加一个能回到主页面的按钮」**。主页＝工具导航页（`https://escapeey.cn/`，PerlerBeads 挂在其子路径 `/PerlerBeads/`）。
在左上角标题名牌左侧新增一枚拟物图标按钮（房子图标），点击返回导航页：

- `index.html`：`.brand` 内 `<h1>` 之前加 `<a class="home-link" href="../" title="返回主页（工具导航）" aria-label="返回主页">`，内嵌 lucide 风格房子 SVG（`aria-hidden`）。
- **相对 `../` 子路径安全**：站点挂 `/PerlerBeads/` 时 `../` → `escapeey.cn/`（导航页）；与全站相对路径策略一致，无需硬编码域名。
  本地 / nginx 根托管时 `../` 退化到自身或父目录（可接受，非目标部署形态）。
- `css/style.css`：`.brand` 加 `gap:10px`；新增 `.home-link`（32×32 拟物凸起图标按钮，镜像 `.theme-toggle`：`neu-raised-sm` 静置凸起、`:active` `neu-pressed-sm` 凹陷、`:hover` 杏色、`text-decoration:none`、SVG 16×16）。
- `js/app.js`：`VERSION` → v0.3.3（徽章 / footer 由既有逻辑写入）。
- 仅改导航 chrome，2D/3D 渲染与算法（`core.js`/`render.js`/`view3d.js`）未改。
- 留证：`docs/analysis/shots/title_{light,dark}.png`（`node test/capture_title.mjs`，含 home-link href/aria-label/图标/位置/凸起断言）。

## 页脚署名（v0.3.2）

需求：**界面右下角不要有「变更文档/开发者日志」等字样，改为「开发者:d00944037」**。

- `index.html`：页脚右侧 `.hint` 文案「变更文档 docs/archive/version/ · 开发者日志 docs/archive/CHANGELOG.md」→ **「开发者:d00944037」**；左侧「PerlerBeads + 版本号」保留。
- 仅改页脚文案（chrome），渲染/算法未改；版本文档/开发者日志仍按回溯纪律维护于 `docs/archive/`（不在界面右下角展示）。
- 留证：`docs/analysis/shots/title_{light,dark}.png`（`node test/capture_title.mjs`，含页脚文案断言）。

## 标题名牌（v0.3.1）

需求：参考 `HoloSticker` 的标题样式，把左上角标题改为「**拼豆生成器**」，去掉「移植自…」副标题小字。
移植 HoloSticker 的「琥珀凸起名牌」标题语言（与其主按钮同一设计语言）：

- `index.html`：`<h1>` 文本 → **拼豆生成器**（浏览器 `<title>` 同步）；移除 `.sub` 副标题与 `.logo` 圆点（HoloSticker 标题为独立名牌，无图标/小字）。
- `css/style.css`：`.brand h1` 改为实心名牌——`background-color: var(--primary)` + `color: var(--primary-foreground)`
  + `box-shadow: var(--neu-raised-sm)`（拟物凸起）+ `border-radius: var(--radius-xl)`（大圆角）+ `padding: 6px 12px` + `font-weight: 600` + `letter-spacing: .025em`；
  浅色/深色随 token 自动切换。移除 `.sub`/`.logo` 规则及其响应式隐藏规则。
- 仅改标题外观（chrome），2D/3D 渲染内容与算法（`core.js`）未改。
- 留证：`docs/analysis/shots/title_{light,dark}.png`（`node test/capture_title.mjs`）。

## 空心/实心豆粒模型（v0.3.0）

需求：**「豆粒需要有空心和实心的两种模型，可以手动切换」**。真实拼豆为中空管，此前 2D/3D 均按实心圆盘/圆柱呈现。
新增「豆粒模型」选择器（实心 / 空心，**默认实心**以保持既有观感），2D/3D 同步切换，内孔半径 = 外半径 × 0.5（`HOLE_RATIO`，两渲染器一致）：

- **2D**（`js/render.js`）：实心=填充圆盘；空心=同心双圆 + `ctx.fill("evenodd")` 只填环带，**内孔保留所选背景**（深灰/浅色/透明，而非页面棋盘格）。
  shade sprite 经 `globalCompositeOperation="destination-out"`（**不透明源**）冲净内孔 + 内缘轻暗环增强管壁立体感。
- **3D**（`js/view3d.js`）：实心=`CylinderGeometry`（闭合圆柱）；空心=`ExtrudeGeometry`（`THREE.Shape` 外圆 + `THREE.Path` 内孔，`rotateX(-π/2)` 对齐 Y 轴），
  内壁法线朝内、上下为环面，真实中空管。两者底面均落在 y=0、高=直径，实例矩阵/取景/GLB 导出逻辑完全共用（导出空心即空心几何）。
- **交互**（`js/app.js`）：`state.model` 默认 `"solid"`；`#model` change → 重建；URL `model=solid|hollow` 覆盖；下载文件名追加 `-{model}`。
- 算法采样（`js/core.js`）未改，真值验证仍 PASS；默认实心，2D/3D 默认观感与 v0.2.0 一致。
- 留证：`docs/analysis/shots/model_{2d,3d}_{solid,hollow}.png`（`node test/capture_model.mjs`）。

## 奶油乳胶拟物风格（v0.2.0）

需求：把页面风格改得与 `HoloSticker` 项目一致。移植其「奶油乳胶拟物（cream latex neumorphism）」设计语言，
**仅改页面外观（chrome），不改 2D/3D 渲染内容**（`render.js` / `view3d.js` 的场景色与算法保持不变）：

- **配色**：暖奶油单一软表面，琥珀 `primary` + 杏色 `apricot` 强调；颜色用 `oklch()` 原值，与 HoloSticker 逐 token 一致。
  浅色默认（`:root`）+ 暖可可深色（`.dark`），同几何、高光更暗。
- **拟物双阴影**：光从左上来——`--neu-raised`（凸起）/ `--neu-pressed`（凹陷）及 `-sm` 变体；
  软表面 `linear-gradient(145deg, --neu-hi, --neu-lo)`。按钮/面板/预设/统计胶囊静置凸起、按下凹陷；
  上传槽位/分段切换容器/滑杆轨道/选择器为凹陷 well，选中项凸起（杏色）。
- **字体**：Geist Variable 拉丁 + 拉丁扩展 woff2 **本地化**到 `css/fonts/`（离线，约 45KB）；中文回退系统字体（同 HoloSticker）。
- **圆角 / 滚动条**：`--radius: 1rem` 大圆角 scale；细瘦主题滚动条（`scrollbar-color`/`::-webkit-scrollbar`）。
- **预览棋盘格**：`.canvas-wrap` 暖色 `repeating-conic-gradient`（浅/深各一套）+ 凹陷 `--neu-pressed`，透明背景透出。
- **主题切换**：`js/app.js` `initTheme()` 从 localStorage `perlerbeads-theme` ?? `prefers-color-scheme` 初始化，
  按钮点击 / **D** 键切换并持久化（焦点守卫：input/textarea/select/button 等不拦截）。
- 留证：`docs/analysis/shots/theme_{light,dark}.png`（`node test/capture_theme.mjs`）。

## 3D 自由视角（v0.1.0）

- **渲染**：`js/view3d.js` 用 `InstancedMesh(CylinderGeometry)` 单 draw call 绘制数万豆粒；
  逐豆颜色经 `instanceColor`（sRGB→线性，与 Blender 采样一致）；`MeshPhysicalMaterial`
  金属（metalness 1 / roughness 0.5）或塑料（metalness 0 / 低 clearcoat，靠漫反射显色）；
  `RoomEnvironment` IBL + 半球光 + 方向光 + ACES 色调映射。
- **交互**：`OrbitControls` 自由轨道视角；密度/风格/背景改动实时重建并保留当前视角。
- **依赖**：Three.js r160 已**本地化**到 `js/vendor/`（含 OrbitControls / RoomEnvironment / GLTFExporter / TextureUtils），
  经 `index.html` 的 importmap 解析，**离线零外部依赖**。
- **导出 GLB**：`GLTFExporter` 输出 `EXT_mesh_gpu_instancing`（含逐豆 `_COLOR_0`），文件小、几何/位置忠实。
  已验证可在 **Blender 5.2** 导入（实例展开为独立网格）。注意：Blender glTF 导入器当前**不映射逐实例颜色**，
  导入后为默认材质（完整颜色见网站 3D 视图）；如需在 Blender 上色可用几何节点按实例着色。

## 明亮观感（v0.1.1）

需求：2D 与 3D **默认都明亮**。此前 2D 金属被刻意压暗（×0.35，复刻 Blender 暗世界参考图），
3D 塑料因 clearcoat 白色反光冲淡颜色而偏暗，两者观感相反。现统一为明亮全彩：

- **2D**（`js/render.js`）：金属底色不再压暗（`dark=1.0`），shade 改为「亮金属环高光 + 极轻暗边」，保留立体感。
- **3D**（`js/view3d.js`）：塑料降 clearcoat（0.6→0.2）与环境镜面（envMapIntensity 0.9→0.7），
  提高半球光（0.35→0.7）增强漫反射，使底色鲜艳；金属保持明亮反射。
- 风格选项更名「明亮金属 / 明亮塑料」。算法采样（`js/core.js`）未改，真值验证仍 PASS。
- 留证：`docs/analysis/shots/bright_{2d,3d}_{metal,plastic}.png`（`node test/capture_bright.mjs`）。

## 默认透明背景（v0.1.2）

需求：2D 与 3D **默认背景透明**。此前默认深灰。现统一为透明：

- `js/app.js` `state.background` 默认 `"transparent"`；`index.html` 背景选项「透明」加 `selected`；
  `js/view3d.js` `this.background` 默认 `"transparent"`（`scene.background=null` + `clearAlpha 0`）。
- 透明时预览区 `.canvas-wrap` 的棋盘格透出（2D canvas 透明像素 / 3D WebGL 透明清屏）；下载 PNG 含 alpha 通道。
- 仍可选深灰 / 浅色；URL `background=dark|light|transparent` 覆盖默认。
- 留证：`docs/analysis/shots/default_bg_{2d,3d}.png`（`node test/capture_default_bg.mjs`）。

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
上传端到端：`node test/ui_upload.mjs`；3D 端到端：`node test/ui_3d.mjs`
（需先起服务 `node tools/serve.mjs 8766` 与带 `--remote-debugging-port=9222` 的无头 Chrome；3D 需 SwiftShader WebGL）。
GLB 入 Blender：`blender -b --python docs/analysis/verify_glb.py -- docs/analysis/sample_beads.glb`。

## 目录

```
index.html / css/ / js/{core,render,app,view3d}.js   站点（view3d=3D 自由视角）
css/fonts/                                    本地化 Geist Variable woff2（离线，拟物主题字体）
js/vendor/                                    本地化 Three.js r160 + addons（离线）
assets/presets/                               内置素材（原图+剪影）
tools/serve.mjs                               零依赖静态服务器
test/{validate,ui_upload,ui_3d,capture_bright,capture_default_bg,capture_theme,capture_model,capture_title,capture_thumbs}.mjs  真值 / 上传 / 3D / 明亮 / 默认背景 / 主题 / 豆粒模型 / 标题名牌 / 缩略图取景
docs/analysis/                                Blender dump、参考渲染、真值、截图、verify_glb.py
docs/deploy/site-root-index.html              导航页（escapeey.cn/）部署参考副本
docs/archive/version/v0-0-1.md … v0-3-4.md    变更文档（回溯点）
docs/archive/CHANGELOG.md                     开发者日志（按版本）
```

## 回溯纪律

每次版本更新：版本号 + git commit + 开发者日志 + 变更文档。
变更文档 `docs/archive/version/vX-Y-Z.md` 记录：改动原因 / 改动方案 / 最终改动方案 / 改动结果 / 遗留事项 / 风险点。
开发者日志 `docs/archive/CHANGELOG.md` 按版本记录时间点、回溯点文件路径、git commit 信息。