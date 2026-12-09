# 拼豆生成器 · PerlerBeads

给它一张图和一张剪影，它在浏览器里把图片变成一颗颗拼豆：2D 预览、3D 自由视角，导出 PNG 或能在 Blender 里打开的 GLB。

## 1. 这是什么

**功能**

- 输入「原图 + 剪影图」，按拼豆密度系数生成豆粒网格，每颗豆取原图对应位置的颜色。
- 8 组内置素材一键载入；也可以分别上传自己的原图和剪影，剪影可以清除（等于整张铺满）。
- 两种渲染风格（明亮金属 / 明亮塑料）、三种背景（深灰 / 浅色 / 透明，默认透明）、两种豆粒模型（实心 / 空心）。
- 2D 预览直接下载全分辨率 PNG；3D 视图可拖拽旋转、滚轮缩放、右键平移，下载当前视角 PNG 或导出 GLB。
- 浅色 / 深色主题，右上角按钮或按 `D` 切换。

**目的**

把 Blender 工程《拼豆.blend》里的几何节点管线原样搬到网页上：同一套算法，浏览器里实时出结果，并能导出回 Blender 继续做。算法部分与 Blender 节点评估的真值逐豆比对过。

**架构**

```
原图 + 剪影
     │
     ▼
js/core.js        纯函数算法：网格规格 → 逐豆采样颜色 → 剪影筛选
     │  { spec, beads[] }
     ├───────────────────┐
     ▼                   ▼
js/render.js        js/view3d.js        两个渲染器共用同一份数据
Canvas 2D           Three.js InstancedMesh
     │                   │
     ▼                   ▼
PNG                 PNG 截图 / GLB

js/app.js          状态、事件、导出、主题（不参与计算）
```

没有构建步骤，没有后端。Three.js r160 和字体都已放进仓库，离线可用。

## 2. 在线体验

- 线上：<https://escapeey.cn/PerlerBeads/>
- 本地：`node tools/serve.mjs 8765`，然后打开 <http://localhost:8765>。零依赖，只要 Node。页面用了 ES 模块，需要经 http 访问，不能直接双击 `index.html`。
- 分享参数：`?preset=DeepSeek&density=15&style=metal&background=transparent&model=solid&view=3d`

## 3. 三步上手

1. **选图**：点一个内置素材，或给「原图」「剪影图」两个槽位各传一张图。
2. **调参与生成**：拖「拼豆密度系数」（3–40，默认 15），选风格、背景、豆粒模型；参数一改右侧就重新出图。
3. **导出**：2D 下点「下载 PNG」；切到「3D 视图」后可以下载当前视角 PNG，或点「导出 GLB」。

## 4. 动手任务（建议按顺序）

### a. 任务 A：加一个内置素材

把 `我的图.jpg` 和 `我的图剪影.png` 放进 `assets/presets/`，在 `js/app.js` 的 `PRESETS` 里加一行：

```js
{ id: "Mine", name: "我的图", original: "我的图.jpg", silhouette: "我的图剪影.png" },
```

刷新页面，缩略图出现在「图片来源」网格里，点击即可载入。如果主体偏下、头部被裁掉，给这一行加 `thumbPos: "50% 40%"`（纵向百分比，0% 是顶部对齐）。

### b. 任务 B：把空心豆的内孔改大

`js/render.js` 和 `js/view3d.js` 各有一个 `HOLE_RATIO = 0.5`（内孔半径 / 外半径）。改成 `0.6`，切到「空心」，2D 和 3D 的内孔都会变大。

两处必须一致，否则同一个模型在 2D 和 3D 下长得不一样。

### c. 任务 C：加一种渲染风格

以「哑光」为例，要改三处：

- `index.html`：`<select id="style">` 里加 `<option value="matte">哑光</option>`。
- `js/render.js`：`makeShadeSprite` 里给 `matte` 加一个分支（现有 `metal` / `plastic` 两条）。
- `js/view3d.js`：`_applyStyle` 里给 `matte` 设一组材质参数（现有两组）。

验证：切到「哑光」，2D 和 3D 观感一致，下载的文件名带 `-matte`。

## 5. 实现原理

**算法**（`js/core.js`，对应 Blender 节点链路）

1. 网格规格：宽高比 `aspect = H / W`；列数 `cols = trunc(密度 × 10)`，行数 `rows = trunc(密度 × 10 × aspect)`，沿用 Blender 浮点转整数的截断。
2. 每豆颜色：在网格点上对原图做双线性采样（对应图像纹理节点的 Linear 插值）。
3. 剪影筛选：对剪影图同一位置采样，取 RGB 平均亮度，大于阈值才放豆。默认阈值 `0.5545`，由 Blender 颜色渐变的黑停位置 `0.1091` 推出（渐变输出 > 0.5 等价于亮度 > 0.5 × (1 + 0.1091)）。
4. 豆粒大小：直径 / 间距 `= 1 − 1 / (10 × 密度)`。

**2D 渲染**（`js/render.js`）

先算每格像素 `cell = floor(sqrt(2400 万 / 总格数))`，限制在 3–24，再建一张 `cols × cell` 宽、`rows × cell` 高的离屏画布。逐豆画一个纯色圆盘，再叠一张预先画好的明暗精灵（高光、暗边）。空心豆用同心双圆加 `evenodd` 只填环带，内孔露出所选背景。

**3D 渲染**（`js/view3d.js`）

所有豆是一个 `InstancedMesh`，一次 draw call。实心用圆柱几何，空心用圆环截面挤出；每颗豆的实例矩阵决定位置，`instanceColor` 决定颜色（按 sRGB 读入后转线性，与 Blender 采样一致）。材质是 `MeshPhysicalMaterial`，光照用 `RoomEnvironment` 环境贴图加半球光和两盏方向光，ACES 色调映射。

**验证**

`node test/validate.mjs` 把 JS 结果与 Blender 导出的真值逐豆比对：掩码 317/317，颜色最大误差 0.005/255。

## 6. 设计工作流（3步）

1. **先把算法抄出来并验真**：逐节点对照 Blender 几何节点链路，写成不依赖 DOM 的纯函数，再和 Blender 真值比对。算法对了，后面的渲染才有意义。
2. **一份数据，两个渲染器**：`generate()` 的输出只有网格规格和每豆的坐标、颜色。2D 和 3D 各写一个渲染器吃这份数据，切换视图时不重新计算。
3. **交互与外观分层**：`app.js` 只管状态和事件（参数变化后防抖 120 毫秒再生成）；外观用奶油乳胶拟物主题，与渲染内容互不影响。

## 7. 常见问题

**剪影图怎么准备？**
灰度图就行：亮的地方放豆，暗的地方留空。默认阈值是平均亮度 0.5545，深色背景加浅色主体最直观。阈值可以在「高级设置」里调。

**不传剪影会怎样？**
整张图铺满，没有空缺。

**剪影图和原图尺寸不一样行不行？**
可以，但剪影会按同一套网格采样，等于被拉伸到原图的宽高比上。想对得准就保持同比例。

**图片很大会不会卡？**
加载时最长边自动缩到 4096 像素再采样。

**导出的 PNG 多大？**
宽 = 列数 × 每格像素。密度 15、1080×1935 的图是 150 × 268 格，每格 24 像素，导出 3600 × 6432。

**3D 里能放多少颗豆？**
豆数没有硬上限。几何分段会按豆数自动降低（2 万以内 32 段，8 万以内 20 段，更多 12 段）来控制顶点量。

**GLB 导入 Blender 后没有颜色？**
导出用的是 `EXT_mesh_gpu_instancing` 加逐实例颜色 `_COLOR_0`。Blender 5.2 能导入（实例展开为独立网格），但它的 glTF 导入器目前不读逐实例颜色，所以是默认材质。颜色以网站 3D 视图为准。

**3D 视图黑屏？**
需要 WebGL。无头环境要用 SwiftShader 软件渲染。

**透明背景下预览区是格子？**
那是预览区的棋盘格，表示透明。导出的 PNG 带 alpha 通道。

## 8. 技术附录

### a. 实现形态

- 原生 JavaScript，无框架、无构建。`core.js` 和 `render.js` 是 UMD 写法，浏览器挂全局，Node 下可 `require`（真值测试用）。
- Three.js r160 及 OrbitControls、RoomEnvironment、GLTFExporter 放在 `js/vendor/`，经 `index.html` 的 importmap 解析。
- 字体 Geist Variable 本地化到 `css/fonts/`，中文回退系统字体。
- 主题是奶油乳胶拟物风格：颜色用 `oklch()` 定义，浅色和深色两套。
- 纯静态站点，GitHub Pages 托管。
- 当前版本 v0.3.4；版本与变更记录在 `docs/archive/`（开发者日志 `CHANGELOG.md`，各版本文档 `version/vX-Y-Z.md`）。

```
index.html
css/style.css, css/fonts/        样式与字体
js/core.js                       算法
js/render.js                     2D 渲染
js/view3d.js                     3D 视图
js/app.js                        交互
js/vendor/                       Three.js r160 及扩展
assets/presets/                  内置素材（原图 + 剪影）
tools/serve.mjs                  零依赖静态服务器
test/                            真值、上传、3D、主题、缩略图等测试脚本
docs/                            分析数据、截图、部署与版本文档
```

### b. 渲染管线

**2D**

1. `core.generate()` 得到 `{ spec, beads }`。
2. `render.renderBeads()`：算 `cell`，建离屏画布，填背景；逐豆画圆盘（空心用 `evenodd` 环带），再叠明暗精灵。空心时精灵本身先用 `destination-out` 冲掉内孔。
3. `app.drawPreview()`：把离屏画布等比缩放、居中画进预览区。
4. 下载：`canvas.toBlob()` 输出全分辨率 PNG。

**3D**

1. 同一个 `{ spec, beads }`。
2. `_buildMesh()`：半径 = `min(间距X, 间距Y) × beadFill / 2`，高 = 直径；建几何（实心圆柱或空心挤出），建 `InstancedMesh`，逐豆 `setMatrixAt` 和 `setColorAt`。
3. 渲染循环：`OrbitControls.update()` 后 `renderer.render()`。
4. 导出：`GLTFExporter` 输出 GLB；PNG 用 `toDataURL()` 截当前视角（渲染器开了 `preserveDrawingBuffer`）。

### c. 参数与 uniform

没有自定义着色器，所以没有 GLSL uniform。参数分两类。

**界面参数**

| 参数 | 取值 | 默认 | 作用 |
|---|---|---|---|
| `density` 拼豆密度系数 | 3–40 | 15 | 决定 `cols`、`rows` 和豆粒大小 |
| `threshold` 剪影阈值 | 0.05–0.95 | 0.5545 | 剪影亮度高于它才放豆 |
| `style` 渲染风格 | `metal` / `plastic` | `metal` | 2D 换明暗精灵，3D 换材质参数 |
| `background` 背景 | `dark` / `light` / `transparent` | `transparent` | 2D 填色或不填，3D 设场景背景或清屏 alpha |
| `model` 豆粒模型 | `solid` / `hollow` | `solid` | 2D 圆盘或环带，3D 圆柱或圆环挤出 |

**固定常量**

| 常量 | 值 | 位置 |
|---|---|---|
| `RAMP_BLACK_POS` | 0.1090909019112587 | `core.js`，Blender 渐变黑停位置 |
| `HOLE_RATIO` | 0.5 | `render.js` 和 `view3d.js` 各一份 |
| `MAX_SAMPLE_SIDE` | 4096 | `app.js`，采样前图片最长边上限 |
| `maxPixels` | 2400 万 | `render.js`，决定 2D 每格像素 |
| 3D 材质（金属） | metalness 1.0、roughness 0.5、clearcoat 0、envMapIntensity 1.0 | `view3d.js` `_applyStyle` |
| 3D 材质（塑料） | metalness 0、roughness 0.4、clearcoat 0.2、clearcoatRoughness 0.3、envMapIntensity 0.7 | `view3d.js` `_applyStyle` |
| 色调映射 | ACES Filmic，曝光 1.05 | `view3d.js` 渲染器 |

### d. 素材规范与适配方法

**原图**：浏览器能解码的图片都行（JPG、PNG、WebP 等）。最长边超过 4096 像素会先缩小再采样。

**剪影图**：灰度图，亮处放豆。最好和原图同宽高比。

**内置素材**：放在 `assets/presets/`，一组两张——`<名字>.jpg`（原图）和 `<名字>剪影.png`（剪影），然后在 `js/app.js` 的 `PRESETS` 里登记。缩略图直接用原图，顶部对齐裁切；主体偏下的素材用 `thumbPos` 单独取景。

**导出**：PNG 是全分辨率成品，文件名带预设名、密度、风格和模型。GLB 保留几何、位置和逐实例颜色。

## 9. 后续规划

**已知遗留**

- GLB 的逐实例颜色在 Blender 里不显示。可能的解法：导出时把实例展开成带顶点色的独立网格，或者提供一个 Blender 端的几何节点着色脚本。
- 缩略图取景是按素材标定的百分比，换素材要重新标定。
- 空心豆在 3D 下的顶点数比实心多，豆数很大时靠降低分段控制。

**可以考虑的方向**

- 把颜色映射到真实拼豆的色号，统计每种颜色需要多少颗。
- 导出时可选每格像素或固定尺寸。
- 按剪影的包围盒自动给缩略图取景。
