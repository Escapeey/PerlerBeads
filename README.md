# 技术货架说明 · 拼豆生成器（PerlerBeads）

> 一句话介绍：一个纯前端的拼豆生成器——给它一张图和一张剪影，浏览器里按密度生成一颗颗拼豆，2D 预览或 3D 自由视角查看，并导出 PNG / GLB。

## 1. 这是什么

### 功能

- **输入**：原图 + 剪影图；点 8 个内置预设一键载入，或分别上传自己的两张图；剪影可清除（等于整张铺满）。
- **算法**：拼豆密度系数 3–40（默认 15）决定网格；每颗豆取原图对应位置的颜色；剪影亮度高于阈值处才放豆。
- **2D 预览**：明亮金属 / 明亮塑料两种风格；深灰 / 浅色 / 透明三种背景（默认透明）；实心 / 空心两种豆粒模型。
- **3D 视图**：three.js 实例化渲染；拖拽旋转、滚轮缩放、右键平移；可重置视角、自动旋转。
- **导出**：2D 全分辨率 PNG；3D 当前视角 PNG；GLB（可在 Blender 打开）。
- **全屏预览**：顶栏按钮进入，预览铺满屏幕、界面其余部分隐藏，右上角退出；手机可用（没有全屏 API 的浏览器退化为页面内铺满）。
- **其他**：深色模式（右上角按钮或 `D` 键）、左上角返回主页按钮。

### 目的

把 Blender 工程《拼豆.blend》的几何节点管线原样搬到浏览器：同一套算法，网页里实时出结果，还能导出回 Blender 继续做。算法与 Blender 节点评估的真值逐豆比对过（掩码 317/317，颜色误差小于 0.01/255）。零后端、纯静态部署，所有计算都在客户端完成。

### 架构

原生 JavaScript（无框架、无构建）+ Canvas 2D + three.js r160（本地化到 `js/vendor/`，经 importmap 解析）。

| 文件 | 行数 | 职责 |
| --- | --- | --- |
| `js/core.js` | 115 | 拼豆算法：网格规格、双线性采样、剪影筛选（纯函数，浏览器 / Node 双用） |
| `js/render.js` | 126 | Canvas 2D 渲染：离屏画布、逐豆圆盘、明暗精灵、空心环带 |
| `js/view3d.js` | 260 | `BeadViewer` 类：实例化网格、材质与光照、轨道相机、PNG / GLB 导出 |
| `js/app.js` | 353 | 状态、预设与上传、参数绑定、2D / 3D 切换、导出、主题 |
| `css/style.css` | 393 | 奶油乳胶拟物主题（浅色 / 深色两套 token） |
| `index.html` | 136 | 页面结构：顶栏、参数面板、预览区、页脚 |

数据流：图片 → `loadImage()`（最长边缩到 4096，取像素）→ `core.generate()` → `{ spec, beads }` → 2D 走 `render.renderBeads()`，3D 走 `BeadViewer.setResult()` → 下载 PNG / 导出 GLB。

测试：`node test/validate.mjs` 与 Blender 真值比对；`test/capture_*.mjs`（标题名牌、缩略图取景、手机布局 `capture_mobile.mjs`、全屏 `capture_fullscreen.mjs` 等）与 `test/ui_*.mjs` 需要先起 `node tools/serve.mjs 8766` 和带 `--remote-debugging-port=9222` 的无头 Chrome。

部署：push `main` → GitHub Pages（子路径 `/PerlerBeads/`）。

开发规范：版本号 + git commit + 开发者日志 + 变更文档，开发者日志见 [docs/archive/CHANGELOG.md](docs/archive/CHANGELOG.md)，各版本变更文档见 `docs/archive/version/`。

## 2. 在线体验

- 地址：https://escapeey.cn/PerlerBeads/ （工具导航页：https://escapeey.cn/ ）
- 建议依次试：
  1. 点一个内置预设，看右侧的拼豆图；拖动密度系数，看豆粒变密、网格变大。
  2. 换风格（金属 / 塑料）和背景（深灰 / 浅色 / 透明）。
  3. 把豆粒模型切到「空心」，看内孔透出背景。
  4. 切到「3D 视图」，拖拽旋转、滚轮缩放，再点「自动旋转」。
  5. 下载 PNG；切到 3D 导出 GLB，用 Blender 打开。
  6. 点顶栏右侧的全屏按钮，预览铺满屏幕；右上角退出。

## 3. 三步上手

1. **打开**：访问在线地址；或本地运行（Node）：

   ```sh
   node tools/serve.mjs 8765     # 零依赖静态服务器，然后打开 http://localhost:8765
   ```
2. **给两张图**：点内置预设，或分别上传「原图」和「剪影图」。
3. **调参与导出**：拖密度系数，换风格 / 背景 / 豆粒模型，参数一改就重新出图；满意后「下载 PNG」，或切到 3D「导出 GLB」。

## 4. 动手任务（建议按顺序）

### a. 任务 A：密度与网格——弄清"密度系数"到底在算什么

- 步骤：载入任一预设，把密度系数从 3 拖到 40，盯着「网格 W×H」和「豆粒 N」的变化。
- 观察点：
  - 列数 = trunc(密度 × 10)，行数 = trunc(密度 × 10 × 宽高比)，所以密度 15 是 150 列；
  - 密度翻倍，豆数约变成四倍；
  - 豆粒直径 / 间距 = 1 − 1 / (10 × 密度)，密度越大，豆越圆、缝隙越小。
- 产出：一张不同密度下的对比图 + 一句话结论。

### b. 任务 B：剪影与阈值——理解"哪里放豆"

- 步骤：载入预设，展开「高级设置」，把剪影阈值从 0.05 拖到 0.95；再点「清除」去掉剪影。
- 观察点：
  - 剪影平均亮度高于阈值的地方才有豆，阈值越高豆越少；
  - 默认 0.5545 来自 Blender 颜色渐变的黑停位置（0.5 × (1 + 0.1091)）；
  - 清除剪影后整张铺满。
- 产出：阈值调高、调低各一张对比图。

### c. 任务 C：素材适配——用自己的图做一张成品

- 步骤：准备一张图和它的灰度剪影 → 分别上传 → 调密度 → 下载 PNG；切到 3D 导出 GLB，在 Blender 打开。
- 观察点：
  - 剪影最好与原图同宽高比，否则会被拉伸；
  - 最长边超过 4096 像素会先缩小再采样；
  - 导出的 PNG 宽 = 列数 × 每格像素（每格 3–24 像素，总像素不超过 2400 万）；
  - GLB 在 Blender 里是默认材质，导入器不读逐实例颜色。
- 产出：PNG 和 GLB 各一份。

## 5. 实现原理

### 豆 = 网格上的一个采样点

- 网格：宽高比 `aspect = H / W`；列数 `cols = trunc(密度 × 10)`，行数 `rows = trunc(密度 × 10 × aspect)`，沿用 Blender 浮点转整数的截断。
- 颜色：在网格点上对原图做双线性采样（对应图像纹理节点的 Linear 插值）；UV 约定 `v = 0` 在图片底部。
- 筛选：对剪影图同一位置采样，取 RGB 平均亮度，大于阈值才放豆。默认阈值 `0.5545` 由 Blender 颜色渐变的黑停位置 `0.1091` 推出（渐变输出 > 0.5 等价于亮度 > 0.5 × (1 + 0.1091)）。
- 大小：直径 / 间距 `= 1 − 1 / (10 × 密度)`。

### 2D = 离屏画布 + 一张明暗精灵

1. 每格像素 `cell = floor(sqrt(2400 万 / 总格数))`，限制在 3–24。
2. 建一张 `cols × cell` 宽、`rows × cell` 高的离屏画布，填背景。
3. 逐豆画一个纯色圆盘，再叠一张预先画好的明暗精灵（高光、暗边）。
4. 空心豆用同心双圆加 `evenodd` 只填环带；精灵本身先用 `destination-out` 冲掉内孔，内孔露出所选背景。

### 3D = 一个 InstancedMesh

- 几何：实心是圆柱；空心是圆环截面挤出（外圆 + 内孔），底面落在 `y = 0`，高 = 直径。分段按豆数自适应。
- 实例：每颗豆一个矩阵（位置）和一个 `instanceColor`（按 sRGB 读入后转线性，与 Blender 采样一致）。所有豆一次 draw call。
- 材质：`MeshPhysicalMaterial`；金属 metalness 1 / roughness 0.5，塑料 metalness 0 / roughness 0.4 / clearcoat 0.2。
- 光照：`RoomEnvironment` 环境贴图（IBL）+ 半球光 + 主光和补光两盏方向光；ACES 色调映射。
- 相机：`PerspectiveCamera`（fov 45°）+ `OrbitControls`，按网格外接范围自动取景。

### 与 Blender 的对应

| Blender《拼豆.blend》 | 网页 |
| --- | --- |
| 图像信息 → H/W | `gridSpec().aspect` |
| 合并 XYZ × 密度 → 栅格 Size X/Y | `sizeX` / `sizeY` |
| × 10 → 栅格 Vertices X/Y（浮点截断） | `cols` / `rows` |
| 图像纹理（原图，Linear） | `sampleBilinear(original, u, v)` |
| 图像纹理（剪影）→ 颜色渐变 → > 0.5 | `silhouetteSelect(lum, threshold)` |
| 实例化圆柱（缩放 0.05 vs 间距） | `beadFill = 1 − 1 / (10 × 密度)` |
| 存储 color 属性 | 2D 逐豆填色 / 3D `instanceColor` |
| Principled Metallic=1 / Roughness=0.5 | `MeshPhysicalMaterial(metalness 1, roughness 0.5)` |
| EEVEE + 世界光 + 点光 | `RoomEnvironment` IBL + 半球光 + 方向光 + ACES |
| 自由视角 | `OrbitControls` |

## 6. 设计工作流（3 步）

1. **先把算法抄出来并验真**：逐节点对照 Blender 几何节点链路，写成不依赖 DOM 的纯函数 `core.js`，再和 Blender 导出的真值逐豆比对。算法对了，后面的渲染才有意义。
2. **一份数据，两个渲染器**：`generate()` 只输出网格规格和每豆的坐标、颜色。2D 和 3D 各写一个渲染器吃这份数据，切换视图时不重新计算。
3. **交互与外观分层**：`app.js` 只管状态和事件（参数变化后防抖 120 毫秒再生成）；外观用奶油乳胶拟物主题，与渲染内容互不影响。

## 7. 常见问题

| 问题 | 原因与处理 |
| --- | --- |
| 剪影图怎么准备 | 灰度图：亮处放豆，暗处留空。默认阈值是平均亮度 0.5545，可在「高级设置」里调。 |
| 不传剪影会怎样 | 整张图铺满，没有空缺。 |
| 剪影图和原图尺寸不一样 | 可以，但剪影会按同一套网格采样，等于被拉伸到原图的宽高比上；想对得准就保持同比例。 |
| 图片很大会不会卡 | 加载时最长边自动缩到 4096 像素再采样。 |
| 导出的 PNG 多大 | 宽 = 列数 × 每格像素。密度 15、1080×1935 的图是 150 × 268 格，每格 24 像素，导出 3600 × 6432。 |
| 透明背景下预览区是格子 | 那是预览区的棋盘格，表示透明；导出的 PNG 带 alpha 通道。 |
| 空心和实心怎么选 | 实心是默认；空心是真实中空管，内孔半径是外半径的一半。2D 内孔透出所选背景，3D 是圆环截面挤出。 |
| 3D 视图黑屏 | 需要 WebGL；无头环境要用 SwiftShader 软件渲染。 |
| 手机上在 3D 画布里滑动，页面不滚动 | 3D 画布把触摸留给了视角控制（单指旋转、双指缩放和平移）；在画布以外的区域滑动来滚动页面。 |
| 点全屏后地址栏还在 | iPhone Safari 这类浏览器对非视频元素没有全屏 API，此时是页面内铺满：预览占满可见区域，但地址栏不会隐藏。 |
| GLB 导入 Blender 后没有颜色 | 导出用 `EXT_mesh_gpu_instancing` + 逐实例颜色 `_COLOR_0`。Blender 5.2 能导入（实例展开为独立网格），但它的 glTF 导入器不读逐实例颜色。颜色以网站 3D 视图为准。 |
| 直接双击 `index.html` 打不开 | 页面用 ES 模块加载脚本，浏览器在 `file://` 下会拦截；用 `node tools/serve.mjs` 起服务访问。 |
| 缩略图把头裁掉了 | 缩略图默认顶部对齐；主体偏下的素材在 `PRESETS` 里加 `thumbPos`（如 `"50% 65%"`）。 |

## 8. 技术附录

### a. 实现形态

- 纯前端静态站点，原生 JavaScript，无框架、无构建、无后端。
- 状态：`app.js` 里的一个 `state` 对象；持久化只有主题（`localStorage` 的 `perlerbeads-theme`）。
- 2D：Canvas 2D，离屏画布渲染后缩放进预览区。
- 3D：WebGL（three.js `WebGLRenderer`，`alpha` + `antialias` + `preserveDrawingBuffer`，ACES 色调映射）。
- 导出：全部在客户端——`canvas.toBlob`、`toDataURL`、`GLTFExporter`。
- 部署：GitHub Pages（仓库根 `.nojekyll`，子路径 `/PerlerBeads/`）。

| 依赖 | 版本 | 用途 |
| --- | --- | --- |
| three | r160 | WebGL 渲染（`js/vendor/three.module.js`） |
| OrbitControls | r160 | 轨道相机 |
| RoomEnvironment | r160 | 环境光照（IBL） |
| GLTFExporter | r160 | GLB 导出（依赖同目录的 TextureUtils） |
| Geist Variable | — | 拉丁字体（`css/fonts/`，中文回退系统字体） |

### b. 渲染管线

```
原图 / 剪影（内置预设或上传）
 └─ loadImage()              最长边缩到 4096 → canvas → getImageData
    └─ core.generate()
       ├─ gridSpec()         cols / rows / 间距 / beadFill
       ├─ sampleBilinear()   逐格取原图颜色
       └─ silhouetteSelect() 剪影亮度 > 阈值才放豆
          └─ { spec, beads[] }
             ├─ render.renderBeads()        2D
             │   ├─ cell = clamp(floor(sqrt(2400 万 / 总格数)), 3, 24)
             │   ├─ 填背景 → 逐豆画圆盘（空心用 evenodd 环带）
             │   └─ 叠明暗精灵（空心先 destination-out 冲孔）
             │      └─ drawPreview()        等比缩放居中 → 下载 PNG
             └─ BeadViewer.setResult()      3D
                 ├─ _makeBeadGeometry()     实心圆柱 / 空心圆环挤出
                 ├─ InstancedMesh           setMatrixAt / setColorAt（sRGB → 线性）
                 ├─ _frame()                按外接范围取景
                 └─ 渲染循环                OrbitControls → renderer.render
                    └─ snapshotPNG() / exportGLB()
```

参数一改，2D 和 3D 都会用新的 `{ spec, beads }` 重建；3D 重建后保留当前的轨道视角。

### c. 参数与 uniform

`state`（`js/app.js`）：

| 参数 | 默认 | 范围 | 作用 | 落到哪里 |
| --- | --- | --- | --- | --- |
| `density` | 15 | 3–40 | 网格列数 / 行数、豆粒大小 | `core.gridSpec` → 2D 的 `cell` 与半径、3D 的半径与间距 |
| `threshold` | 0.5545454509556294 | 0.05–0.95 | 剪影筛选阈值 | `core.silhouetteSelect` |
| `style` | metal | metal / plastic | 渲染风格 | 2D 明暗精灵；3D 材质参数 |
| `background` | transparent | dark / light / transparent | 背景 | 2D 填色或不填；3D 场景背景 / 清屏 alpha |
| `model` | solid | solid / hollow | 豆粒模型 | 2D 圆盘 / 环带；3D 圆柱 / 圆环挤出 |
| `viewMode` | 2d | 2d / 3d | 预览模式 | 切换渲染器 |

URL 参数：`preset`、`density`、`style`、`background`、`model`、`view`、`auto`。

固定常量：

| 常量 | 值 | 位置 |
| --- | --- | --- |
| `RAMP_BLACK_POS` | 0.1090909019112587 | `core.js`，Blender 渐变黑停位置 |
| `HOLE_RATIO` | 0.5 | `render.js`、`view3d.js` 各一份 |
| `MAX_SAMPLE_SIDE` | 4096 | `app.js`，采样前图片最长边上限 |
| `maxPixels` | 24e6 | `render.js`，2D 画布总像素上限 |
| 每格像素 | 3–24 | `render.js` |
| 3D 分段 | 32（≤ 2 万豆）/ 20（≤ 8 万）/ 12（更多） | `view3d.js` |
| 相机 | PerspectiveCamera，fov 45° | `view3d.js` |
| 色调映射 | ACES Filmic，曝光 1.05 | `view3d.js` |

没有自定义着色器，所以没有 GLSL uniform。3D 的观感由 `MeshPhysicalMaterial` 的 PBR 参数决定：

| 风格 | metalness | roughness | clearcoat | clearcoatRoughness | envMapIntensity |
| --- | --- | --- | --- | --- | --- |
| metal | 1.0 | 0.5 | 0 | — | 1.0 |
| plastic | 0.0 | 0.4 | 0.2 | 0.3 | 0.7 |

光照：`RoomEnvironment`（PMREM，sigma 0.04）、`HemisphereLight(0xffffff, 0x404048, 0.7)`、主光 `DirectionalLight` 1.1（位置 6, 12, 8）、补光 0.35（位置 −8, 4, −6）。

背景色：

| 背景 | 2D | 3D |
| --- | --- | --- |
| dark | `#565656` | `0x3f434a` |
| light | `#f2efe8` | `0xf2efe8` |
| transparent | 不填 | `scene.background = null`，清屏 alpha 0 |

导出规格：

| 格式 | 尺寸 | 备注 |
| --- | --- | --- |
| PNG（2D） | `cols × cell` 宽，`rows × cell` 高 | 透明底带 alpha；文件名带预设名、密度、风格、模型 |
| PNG（3D） | 画布尺寸 × 设备像素比（上限 2） | 当前视角 |
| GLB | — | `EXT_mesh_gpu_instancing` + `_COLOR_0` |

### d. 素材规范与适配方法

| 项目 | 规范 |
| --- | --- |
| 格式 | 浏览器能解码的图片：JPG、PNG、WebP 等 |
| 尺寸 | 最长边超过 4096 像素会先缩小再采样 |
| 剪影 | 灰度图，亮处放豆（平均亮度 > 阈值）；可清除 |
| 比例 | 剪影最好与原图同宽高比，否则按同一套网格采样会被拉伸 |
| 颜色 | 按 sRGB 读入；3D 实例颜色转线性空间 |
| 导出 | PNG 为全分辨率成品；GLB 保留几何、位置和逐实例颜色 |

新增一个内置预设：

1. 把 `<名字>.jpg`（原图）和 `<名字>剪影.png`（剪影）放进 `assets/presets/`；
2. 在 `js/app.js` 的 `PRESETS` 里加一条 `{ id, name, original, silhouette }`，缩略图取景不理想时再加 `thumbPos`（如 `"50% 65%"`）。

## 9. 后续规划

以下是建议清单，不是承诺：

- **GLB 颜色入 Blender**：导出时把实例展开成带顶点色的独立网格，或提供 Blender 端的几何节点着色脚本。
- **色号映射**：把颜色映射到真实拼豆的色号，统计每种颜色需要多少颗。
- **导出选项**：可选每格像素或固定尺寸；导出 SVG。
- **自动取景**：按剪影的包围盒自动给缩略图取景。
- **性能**：把采样与生成放进 Web Worker。
