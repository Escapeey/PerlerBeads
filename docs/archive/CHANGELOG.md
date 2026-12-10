# 开发者日志 · CHANGELOG

按版本号记录每次改动的时间点、回溯点文件路径、git commit 信息。
回溯纪律：版本号 + git commit + 开发者日志 + 变更文档（详见各版本 `docs/archive/version/vX-Y-Z.md`）。

---

## 部署 — 导航页新增 HoloCard 卡片「卡片生成器」

- **时间点**：2026-12-10 14:45 (+0800)
- **类型**：ops / 部署文档（改用户级 Pages 仓库 `Escapeey/Escapeey.github.io` 的导航页 + 本仓库参考副本，非站点版本 bump）
- **文档（回溯点）**：[`docs/deploy/site-root-index.html`](../deploy/site-root-index.html)
- **改动摘要**：针对「把 HoloCard 网站也上架到灵感工坊首页」「新上架的 HoloCard 卡片中文名称为卡片生成器」。
  经 Git Data API 在导航页卡片网格末尾加一张卡片：中文名「卡片生成器」、英文名 HoloCard、链接 `./HoloCard/`、状态「已上线」。
  提交 `a76500e`（新增卡片）、`2e45e44`（简介补充 GIF 导出，对齐 HoloCard 线上 v0.7.1）。参考副本同步。
- **验证**：`https://escapeey.cn/` → 200，三张卡片（拼豆生成器 / 全息贴纸生成器 / 卡片生成器）；`https://escapeey.cn/HoloCard/` → 200（v0.7.1）。
- **遗留 / 风险**：HoloCard 仓库与 HoloSticker 仓库各自的 `docs/deploy/site-root-index.html` 仍是旧版（生成器工具 / 全息贴纸工作室 / 开发者:d00944037），未同步；
  HoloCard 本地 v0.8.0 三个提交未推送，线上为 v0.7.1；发布脚本 `tools/nav-publish.mjs` 未纳入版本库。

---

## v0.4.0 — 全屏预览按钮（手机可用）

- **时间点**：2026-12-10 09:28 (+0800)
- **变更文档（回溯点）**：[`docs/archive/version/v0-4-0.md`](version/v0-4-0.md)
  - 含：改动原因 / 改动方案 / 最终改动方案 / 改动结果 / 遗留事项 / 风险点
- **改动摘要**：针对「参考 HoloSticker 最近的更改，加个全屏显示的按钮」，移植 HoloSticker v0.13.0（其提交 `2363ac1`）的做法。
  顶栏右侧加全屏入口；进入后隐藏顶栏 / 参数面板 / 统计与操作 / 页脚，预览铺满视口，右上角浮动退出按钮（手机 40px、≥640px 32px）；优先浏览器 Fullscreen API，不支持或被拒时页面内铺满；`fullscreenchange` 与 Esc 同步退出；<380px 隐藏顶栏版本徽章。
  新增 `test/capture_fullscreen.mjs`；`capture_mobile` 的 3D 留证改为读 3D 画布。**仅改布局与交互，2D/3D 渲染与算法未改**。

### 回溯点文件路径

| 类别 | 路径 |
|---|---|
| 页面 | `index.html`（`#fullscreenBtn` / `#fullscreenExit`；v0.4.0 徽章 / footer） |
| 版本/交互 | `js/app.js`（`VERSION="v0.4.0"`；全屏切换与同步） |
| 样式 | `css/style.css`（全屏按钮、`.fs` 布局、窄屏徽章） |
| 测试/留证 | `test/capture_fullscreen.mjs`（新增）、`test/capture_mobile.mjs`、`test/capture_title.mjs`、`docs/analysis/shots/fullscreen_{desktop_2d,desktop_3d,mobile_2d}.png`（新增）、`mobile_{2d,3d}.png` / `title_{light,dark}.png`（刷新） |
| 说明 | `README.md`（功能、在线体验、常见问题、测试说明） |
| 渲染/算法（未改） | `js/core.js`、`js/render.js`、`js/view3d.js` |

### git commit 信息（本版本 commit 位置总结）

| 序 | 类型 | 短哈希 | 完整哈希 | 说明 |
|---|---|---|---|---|
| H1 | code | `0a8555f` | `0a8555f338b8c75deb62c8c491cc655259721c22` | feat: v0.4.0 全屏预览按钮（手机可用） |
| H2 | docs | `da7f962` | `da7f962ab48d43c930e5122f8b5bd8ad12798a95` | docs: v0.4.0 变更文档 + 开发者日志（六回溯点齐全） |
| H3 | bookkeeping | 本条记录所在提交 | — | chore: 在 CHANGELOG 回填 H2 哈希，闭合回溯链 |

> 验证结论：`node test/capture_fullscreen.mjs` → ALL PASS（桌面 2D / 3D、手机 390、360 / 320，无页面错误）；`node test/capture_mobile.mjs` → ALL PASS；`node test/capture_title.mjs` → ALL PASS（徽章 v0.4.0 === footer）；
> `node test/capture_thumbs.mjs` → ALL PASS；`node test/validate.mjs` → PASS（317/317，maxErr 0.005/255）。无头环境里原生全屏不生效，验证的是页面内铺满路径，原生全屏未在真机验证。
> 遗留：全屏下无法导出（按钮在隐藏的统计 / 操作行里）；3D 留证为画布内容，不含工具条与退出按钮。

---

## v0.3.5 — 手机端布局修复（窄屏自然滚动、面板不再互相遮挡、按钮文字不竖排）

- **时间点**：2026-12-09 17:47 (+0800)
- **变更文档（回溯点）**：[`docs/archive/version/v0-3-5.md`](version/v0-3-5.md)
  - 含：改动原因 / 改动方案 / 最终改动方案 / 改动结果 / 遗留事项 / 风险点
- **改动摘要**：针对「我们这个网站在手机上布局就乱了」。窄屏沿用桌面端「视口固定 + 侧栏内滚」，单列下两块面板被压进一屏，参数面板内容溢出、压在预览区上。
  `css/style.css` ≤900px 断点改为文档自然滚动；统计与操作分两行；按钮文字不折行；槽位按钮行放不下时整行换行；3D 工具条限宽可换行；触屏下提示换成手势说明（`index.html` 拆 `.hint-mouse` / `.hint-touch`）。`VERSION` → v0.3.5。
  新增 `test/capture_mobile.mjs`（390 / 360 宽，2D + 3D）。**仅改布局与文案，2D/3D 渲染与算法未改**。

### 回溯点文件路径

| 类别 | 路径 |
|---|---|
| 页面 | `index.html`（3D 工具条提示拆分；v0.3.5 徽章 / footer） |
| 版本 | `js/app.js`（`VERSION="v0.3.5"`） |
| 样式 | `css/style.css`（响应式断点重写、按钮不折行、触屏提示） |
| 测试/留证 | `test/capture_mobile.mjs`（新增）、`test/capture_title.mjs`、`docs/analysis/shots/mobile_{2d,3d}.png`（新增）、`title_{light,dark}.png`（刷新） |
| 说明 | `README.md`（测试说明、常见问题补一条） |
| 渲染/算法（未改） | `js/core.js`、`js/render.js`、`js/view3d.js` |

### git commit 信息（本版本 commit 位置总结）

| 序 | 类型 | 短哈希 | 完整哈希 | 说明 |
|---|---|---|---|---|
| H1 | code | `98dff01` | `98dff01cccde82ccfef82b923999f4e62de9a9f0` | fix: v0.3.5 手机端布局修复（窄屏自然滚动、面板不再互相遮挡、按钮文字不竖排） |
| H2 | docs | `d08dfd7` | `d08dfd7ea382ae35b5f43e97f6408911b09146f5` | docs: v0.3.5 变更文档 + 开发者日志（六回溯点齐全） |
| H3 | bookkeeping | 本条记录所在提交 | — | chore: 在 CHANGELOG 回填 H2 哈希，闭合回溯链 |

> 验证结论：`node test/capture_mobile.mjs` → ALL PASS（390×844 与 360×800，2D 8 项 / 3D 10 项，无页面错误）；`node test/capture_title.mjs` → ALL PASS（徽章 v0.3.5 === footer）；
> `node test/capture_thumbs.mjs` → ALL PASS；`node test/validate.mjs` → PASS（317/317，maxErr 0.005/255）。`capture_model` / `capture_theme` / `ui_3d` / `ui_upload` 本次未重跑（布局与文案改动，渲染零变更）。
> 遗留：手机上预览在折叠线以下，生成后需手动下滚；3D 画布上的触摸留给视角控制，页面滚动靠画布以外的区域。

---

## 文档 — README 换版为「技术货架」格式说明（对齐 HoloSticker README）

- **时间点**：2026-12-09 11:30 (+0800)；格式对齐 2026-12-09 11:43 (+0800)
- **类型**：文档（README 换版，非站点版本 bump，不改渲染代码）
- **改动摘要**：针对「给这个 demo 生成一个技术货架的说明，这个文件可以作为 README」，随后「内容格式和 HoloSticker 的 readme 一样」。
  原 README（运行 / 使用 / 逐版本改动说明 / 算法对照 / 目录 / 回溯纪律）整体替换为「技术货架」格式说明：一句话介绍 + 这是什么 / 在线体验 / 三步上手 / 动手任务 / 实现原理 / 设计工作流 / 常见问题 / 技术附录 / 后续规划。
  格式与 HoloSticker README（其提交 `1bd9326`）逐节对齐：标题「技术货架说明 · …」、引用块一句话介绍、架构里的文件行数表、动手任务的「步骤 / 观察点 / 产出」、常见问题表、渲染管线代码树、参数表与导出规格表。
  内容对照源码核实（`core.js` / `render.js` / `view3d.js` / `app.js`）。原 README 保留在 git 历史（`89a20d2` 及之前）。
- **遗留 / 风险**：README 不再写站点版本号，以 `js/app.js` 的 `VERSION` 与页面徽章为准；逐版本改动说明查 `docs/archive/version/`。

---

## v0.3.4 — 内置素材缩略图顶部对齐取景（保留人物头部）+ 页脚署名改为 Veyr

- **时间点**：2026-12-09 10:54 (+0800)
- **变更文档（回溯点）**：[`docs/archive/version/v0-3-4.md`](version/v0-3-4.md)
  - 含：改动原因 / 改动方案 / 最终改动方案 / 改动结果 / 遗留事项 / 风险点
- **改动摘要**：针对「参考 HoloSticker 的预览图，调整一下预览图人物的显示，让人物的头显示出来」与「把开发者改为 Veyr」。
  `css/style.css` `.preset img` 加 `object-position: top`（竖幅立绘溢出方框时保留头部）；`js/app.js` `PRESETS` 新增 `thumbPos`，哈基米 `50% 65%` 对准猫头（千问在本仓库素材下无需覆盖）；`index.html` 页脚 → 「开发者:Veyr」；`VERSION` → v0.3.4。
  新增 `test/capture_thumbs.mjs`（取景断言 + 浅深截图 `preset_thumbs_{light,dark}.png`）；`capture_title.mjs` 页脚 / 徽章断言同步。
  导航页参考副本 `docs/deploy/site-root-index.html` 同步线上（灵感工坊 / 全息贴纸生成器 / 开发者:Veyr）。
  版本 → v0.3.4（bugfix：UI 显示修正）。**仅改显示层，2D/3D 渲染与算法未改**。

### 回溯点文件路径

| 类别 | 路径 |
|---|---|
| 页面/文案 | `index.html`（页脚 `.hint` → 开发者:Veyr；v0.3.4 徽章 / footer） |
| 版本/预设 | `js/app.js`（`VERSION="v0.3.4"`；`PRESETS` `thumbPos`） |
| 样式 | `css/style.css`（`.preset img` `object-position: top`） |
| 测试/留证 | `test/capture_thumbs.mjs`（新增）、`test/capture_title.mjs`、`docs/analysis/shots/preset_thumbs_{light,dark}.png`（新增）、`title_{light,dark}.png`（刷新） |
| 导航页参考副本 | `docs/deploy/site-root-index.html`（同步线上 `Escapeey/Escapeey.github.io` main `35eda13`） |
| 说明 | `README.md`、`docs/deploy/github-pages.md` |
| 渲染/算法（未改） | `js/core.js`、`js/render.js`、`js/view3d.js` |

### git commit 信息（本版本 commit 位置总结）

| 序 | 类型 | 短哈希 | 完整哈希 | 说明 |
|---|---|---|---|---|
| H1 | code | `27cb8d5` | `27cb8d52c844d222d073455173fecacab1bf440d` | feat: v0.3.4 内置素材缩略图顶部对齐取景（保留人物头部）+ 页脚署名改为 Veyr |
| H2 | docs | `b6c911d` | `b6c911d6a73a860adb7ff268a0b0b85917a9d149` | docs: v0.3.4 变更文档 + 开发者日志（六回溯点齐全） |
| H3 | bookkeeping | 本条记录所在提交 | — | chore: 在 CHANGELOG 回填 H2 哈希，闭合回溯链 |

> 验证结论：`node test/capture_thumbs.mjs` → ALL PASS（8 预设全部解码、63×63、cover；7 个 `50% 0%`、哈基米 `50% 65%`；浅深一致；无页面错误）；
> `node test/capture_title.mjs` → ALL PASS（徽章 v0.3.4 === footer、页脚「开发者:Veyr」、标题名牌 / 返回主页按钮断言全过）；
> `node test/validate.mjs` → PASS（317/317，maxErr 0.005/255）。`capture_model` / `capture_theme` / `ui_3d` / `ui_upload` 本次未重跑（显示层改动，渲染零变更）。

---

## v0.3.3 — 左上角新增「返回主页」图标按钮（相对 ../ 链接工具导航页）

- **时间点**：2026-12-09 09:42 (+0800)
- **变更文档（回溯点）**：[`docs/archive/version/v0-3-3.md`](version/v0-3-3.md)
  - 含：改动原因 / 改动方案 / 最终改动方案 / 改动结果 / 遗留事项 / 风险点
- **改动摘要**：针对「给这个网站加一个能回到主页面的按钮」，主页＝工具导航页 `https://escapeey.cn/`（PerlerBeads 挂子路径 `/PerlerBeads/`）。
  `index.html` `.brand` 内 `<h1>` 之前加 `<a class="home-link" href="../" aria-label="返回主页">` + lucide 房子 SVG；`css/style.css` `.brand` 加 `gap:10px` + 新增 `.home-link`（32×32 拟物凸起图标按钮，镜像 `.theme-toggle`：`neu-raised-sm` 凸起 / `:active` 凹陷 / `:hover` 杏色）；`app.js` VERSION → v0.3.3。
  **相对 `../` 子路径安全**（`/PerlerBeads/` → `escapeey.cn/` 导航页），不硬编码域名。`capture_title.mjs` 新增 home-link 断言（href==="../"、aria-label==「返回主页」、含图标、位于 h1 前、拟物凸起、圆角）+ 徽章断言 v0.3.3。
  版本 → v0.3.3（bugfix：导航 chrome，非新增产品功能）。**仅改导航外观，2D/3D 渲染与算法未改**。

### 回溯点文件路径

| 类别 | 路径 |
|---|---|
| 页面/导航 | `index.html`（`.brand` 内 `.home-link` href="../" + 房子 SVG；v0.3.3 徽章/footer） |
| 版本 | `js/app.js`（`VERSION="v0.3.3"`） |
| 样式 | `css/style.css`（`.brand` gap + `.home-link` 拟物凸起图标按钮，镜像 `.theme-toggle`） |
| 测试/留证 | `test/capture_title.mjs`（home-link 断言 + 徽章 v0.3.3）、`docs/analysis/shots/title_{light,dark}.png` |
| 说明 | `README.md`（版本行 + 返回主页按钮章节 + 文档列表） |
| 渲染/算法（未改） | `js/core.js`、`js/render.js`、`js/view3d.js` |

### git commit 信息（本版本 commit 位置总结）

| 序 | 类型 | 短哈希 | 完整哈希 | 说明 |
|---|---|---|---|---|
| H1 | code | `59909fd` | `59909fdc90952b509a62b979398c61285542705b` | feat: v0.3.3 左上角新增「返回主页」图标按钮（相对 ../ 链接工具导航页） |
| H2 | docs | `3e8edfa` | `3e8edfad0368a2b8e2d5fb579f39ede72a0df24a` | docs: v0.3.3 变更文档 + 开发者日志（六回溯点齐全） |
| H3 | bookkeeping | 本条记录所在提交 | — | chore: 在 CHANGELOG 回填 H2 哈希，闭合回溯链 |

> 验证结论：`node test/capture_title.mjs` → ALL PASS（home-link href="../"、aria-label「返回主页」、含图标、位于 h1 前、拟物凸起、圆角；徽章 v0.3.3===footer；h1=拼豆生成器 / 名牌 token 比对浅深仍全过 / 页脚署名 / 无页面错误）；回归 `node test/validate.mjs` → PASS（317/317，maxErr 0.005/255）。
> `capture_model`/`capture_theme`/`ui_3d`/`ui_upload` 本次未重跑（导航 chrome 改动，渲染零变更，沿用 v0.3.2 回归结论）。

---

## 部署 — HoloSticker 上线提示词（可复用文档）

- **时间点**：2026-12-08 17:40 (+0800)
- **类型**：ops / 部署文档（新增可复用提示词，非站点版本 bump，不改渲染代码）
- **文档（回溯点）**：[`docs/deploy/holosticker-pages-prompt.md`](../deploy/holosticker-pages-prompt.md)
- **改动摘要**：针对「给我个提示词，我让另一个仓库也上线」。新增整段可复制提示词，供「在 HoloSticker 仓库打开的另一个 Claude Code 会话」把 HoloSticker 挂 Pages（`https://escapeey.cn/HoloSticker/`）并激活根导航页卡片。
  写前已核实 HoloSticker 现状（**v0.10.6**、`origin/main` 同步、`dist` gitignore 未入库、**无 react-router/客户端路由**、vite 无 base、已有 `ci.yml`/`release.yml`、文档纪律同构）。
  提示词要点：**首选 GitHub Actions** 构建+发布（dist 不入库、push 即上线）；**base 只在 Pages 构建传 `--base=/HoloSticker/`**（不永久改 vite.config，保 nginx 8081 根托管）；域名护栏（禁碰 `Escapeey.github.io` CNAME/Pages、禁 force-push、禁动 nginx）；Git Data API 激活导航页卡片；凭据（GCM `git credential fill`，不打印 token）/网络（github.com 弱网重试、api.github.com 稳、github.io 大陆阻断用 escapeey.cn）；沿用 HoloSticker 自身回溯纪律 + commit trailer。
- **遗留 / 风险**：提示词内「已核实事实」为 2026-12-08 快照，HoloSticker 版本/仓库状态变化时需更新；实际上线由另一会话执行，本仓库仅存提示词文档。

---

## 部署 — 根域名 repurpose：博客下线 → 工具导航页（escapeey.cn）

- **时间点**：2026-12-08 17:16 (+0800)
- **类型**：ops / 部署（改用户级 Pages 仓库 `Escapeey/Escapeey.github.io`，非 PerlerBeads 站点版本 bump）
- **文档（回溯点）**：[`docs/deploy/github-pages.md`](../deploy/github-pages.md)「根域名 repurpose」节；导航页参考副本 [`docs/deploy/site-root-index.html`](../deploy/site-root-index.html)
- **改动摘要**：针对「把 `https://escapeey.cn/` 博客下线，域名以后用来做生成器工具」。
  `escapeey.cn` 由用户级 Pages 仓库 `Escapeey.github.io` 的 `CNAME` 持有（apex），工具站 `escapeey.cn/PerlerBeads/` 依赖它 → **保留 Pages+CNAME，只换根目录内容**。
  经 Git Data API（避免 35MB clone 弱网重置）：复用 `CNAME` blob `8d43c66` + 新建 landing `index.html` blob `d390e27` + 空 `.nojekyll`，新 tree `f53bd68`（仅 3 文件），
  commit **`873e4d52af53236652a79bb24180a9e1ed7ffb1f`**（parent `2551cb9`，博客全文件移除但 git 历史保留可恢复），`PATCH refs/heads/main`。
  导航页＝奶油乳胶拟物（同族 oklch），卡片 PerlerBeads（已上线，→ `./PerlerBeads/`）/ HoloSticker（即将上线），页脚 `开发者:d00944037`。
- **验证**：`https://escapeey.cn/` → 200 `<title>Escapeey · 生成器工具`（博客下线）；旧博客路径 `/post/ /archives/ /sw.js /atom.xml` → 404；
  `https://escapeey.cn/PerlerBeads/` 仍 `footerVersion v0.3.2`、`js/app.js`=`application/javascript` 200；Pages `cname: escapeey.cn` 不变。
- **遗留 / 风险**：旧博客 PWA `sw.js` 已移除，曾访问博客的浏览器旧 Service Worker 可能短暂缓存博客（待更新即恢复，必要时放自卸载 sw.js）；
  恢复博客＝`Escapeey.github.io` `git reset --hard 2551cb9`（域名/CNAME 未动）；HoloSticker 上库后导航页卡片转「已上线」并补 `./HoloSticker/` 链接。

---

## 部署 — GitHub Pages 公网托管（PerlerBeads）

- **时间点**：2026-12-08 16:45 (+0800)
- **类型**：ops / 部署（非站点版本 bump，不改站点渲染代码）
- **文档（回溯点）**：[`docs/deploy/github-pages.md`](../deploy/github-pages.md)；新增仓库根 `.nojekyll`
- **改动摘要**：针对「直接挂在 `https://<user>.github.io/PerlerBeads/`，先不管 HoloSticker」，启用 GitHub Pages：
  API `POST /repos/Escapeey/PerlerBeads/pages`（`source: main /`，`build_type: legacy`，HTTP 201）；新增 `.nojekyll` 绕过 Jekyll 纯静态服务。
  **子路径安全已核验**：站点全相对路径（css/js/importmap `./js/vendor`/`assets/presets`/字体 `url(fonts/…)`，URL 参数走 `location.search`），挂 `/PerlerBeads/` 子路径无需改代码。
- **实际访问地址**：**`https://escapeey.cn/PerlerBeads/`**（HTTP 200）——账号绑定**自定义域名 `escapeey.cn`**（账号级验证域名，无仓库 CNAME 文件；证书 approved，有效期至 2027-02-11）。
  `https://escapeey.github.io/PerlerBeads/` 在本机（大陆）网络 **000 不可达**（github.io 常被 DNS 污染/阻断），自定义域名规避之。
- **验证**：启用即 `status: built`；推送 v0.3.2 后重建，首页 `<title>拼豆生成器`、页脚 `footerVersion v0.3.2` + `开发者:d00944037`、`js/app.js`=`application/javascript`、预设图 200。
- **遗留 / 风险**：`https_enforced:false`（建议 Settings→Pages 勾 Enforce HTTPS）；整仓库 public，Pages 从根服务会公开 `docs/`/`test/`（与 github.com 浏览一致，无额外暴露）；
  HoloSticker 待上库后挂 Pages 子路径需 `vite build --base=/HoloSticker/`（绝对根路径限制）。

---

## 部署 — 迁移指南（把网站部署到别的主机）

- **时间点**：2026-12-08 16:29 (+0800)
- **类型**：ops / 部署文档（非站点版本 bump，不改站点代码）
- **文档（回溯点）**：[`docs/deploy/migrate.md`](../deploy/migrate.md)
- **改动摘要**：针对「如果要通过别的主机来配置这个网站，该怎么迁移」，新增迁移指南。要点：
  PerlerBeads 零依赖纯静态（无构建/无后端），迁移 = 取文件 → 静态服务器指向 → 放行端口。
  ① 取文件：`git clone`（**远端当前 v0.3.1，落后本地 v0.3.2 三个提交**，clone 得旧页脚；要最新需先 push 或拷贝本地）
  或拷贝文件夹（托管最小 footprint ≈18.5 MB：`index.html`+`css/`+`js/`+`assets/`+`tools/`；`docs/`/`test/`/`.git/` 托管不需要）。
  ② HoloSticker 拷 `dist/`（29 MB，已构建）即可，无需新主机装 Node；其绝对根路径须挂独立根。
  ③ nginx 适配新主机 `root`/`include mime.types` 绝对路径 + 端口；含 Windows（局域网）与 Linux/VPS（公网）两套配置。
  ④ 新主机 IP + 系统防火墙 +（云）安全组放行；curl 验证。⑤ 替代：GitHub Pages/Vercel/Netlify/Cloudflare Pages 静态托管免运维。
- **遗留 / 风险**：GitHub 远端 v0.3.1 与本地 v0.3.2 不一致（迁移前宜先 push）；Linux 目标注意 `www-data` 读权限与云安全组（常被漏）；
  局域网访客隔离问题同 `nginx.md`。

---

## 部署 — nginx 双站点托管（PerlerBeads + HoloSticker，同一 IP 两端口）

- **时间点**：2026-12-08 16:17 (+0800)
- **类型**：ops / 部署（非站点版本 bump，不改站点代码）
- **文档（回溯点）**：[`docs/deploy/nginx.md`](../deploy/nginx.md) + 配置副本 [`docs/deploy/nginx-sites.conf`](../deploy/nginx-sites.conf)
- **改动摘要**：针对「通过 nginx 托管分配一个 IP，让其他人能打开，这 IP 下挂载当前项目 + HoloSticker 两个页面」，
  下载 nginx **1.30.8（stable，Windows）** 至 `C:/Users/d00944037/nginx/nginx-1.30.8/`，写 `conf/sites.conf`：
  监听 `0.0.0.0:8080`（root = PerlerBeads 仓库根）/ `0.0.0.0:8081`（root = HoloSticker `dist`），各占一个端口根目录
  （HoloSticker dist 用绝对根路径，须挂根；PerlerBeads 相对路径）。`location ~ /\.` deny 隐藏文件；补 `mjs` MIME。
- **访问地址**：`http://7.247.251.30:8080/`（拼豆生成器）、`http://7.247.251.30:8081/`（HoloSticker）。本机 IP `7.247.251.30`（掩码 255.255.254.0，网络 Huawei-Guest）。
- **验证（本机）**：8080 → `<title>拼豆生成器`、页脚 `开发者:d00944037`、`js/app.js`=`application/javascript`；8081 → `<title>Holosticker`、`assets/*.css`=`text/css`、`assets/*.js`=`application/javascript`；LAN IP 两端口均 HTTP 200。
- **遗留 / 风险**：**他人访问需管理员放行防火墙入站 8080/8081**（当前会话非管理员，`netsh` 报「需要提升」；放行命令见部署文档）；
  当前网络 `Huawei-Guest`（公用配置文件）**可能客户端隔离**，放行后他人仍可能打不开，需换允许互访的网络或内网穿透/公网部署。

---

## v0.3.2 — 右下角页脚署名改为「开发者:d00944037」（去掉变更文档/开发者日志字样）

- **时间点**：2026-12-08 16:17 (+0800)
- **变更文档（回溯点）**：[`docs/archive/version/v0-3-2.md`](version/v0-3-2.md)
  - 含：改动原因 / 改动方案 / 最终改动方案 / 改动结果 / 遗留事项 / 风险点
- **改动摘要**：针对「界面右下角不要有变更文档和开发者日志等字样，右下角字样改为 开发者:d00944037」，
  `index.html` 页脚右侧 `.hint`「变更文档 docs/archive/version/ · 开发者日志 docs/archive/CHANGELOG.md」→ **「开发者:d00944037」**（左侧 PerlerBeads+版本保留）；
  `app.js` VERSION → v0.3.2。`capture_title.mjs` 新增页脚文案断言（hint===「开发者:d00944037」、整页脚无「变更文档/开发者日志」）+ 徽章断言 v0.3.2。
  版本 → v0.3.2（bugfix）。**仅改页脚文案（chrome），2D/3D 渲染与算法未改**。

### 回溯点文件路径

| 类别 | 路径 |
|---|---|
| 页面/文案 | `index.html`（页脚 `.hint` → 开发者:d00944037；v0.3.2 徽章/footer） |
| 版本 | `js/app.js`（`VERSION="v0.3.2"`） |
| 样式（未改） | `css/style.css`（`.foot`/`.hint` 沿用，署名自动居右） |
| 测试/留证 | `test/capture_title.mjs`（页脚文案断言 + 徽章 v0.3.2）、`docs/analysis/shots/title_{light,dark}.png`、`theme_{light,dark}.png` |
| 说明 | `README.md`（版本行 + 页脚署名章节 + 文档列表） |
| 渲染/算法（未改） | `js/core.js`、`js/render.js`、`js/view3d.js` |
| 部署（同日 ops） | `docs/deploy/nginx.md`、`docs/deploy/nginx-sites.conf` |

### git commit 信息（本版本 commit 位置总结）

| 序 | 类型 | 短哈希 | 完整哈希 | 说明 |
|---|---|---|---|---|
| H1 | code | `eade213` | `eade213be4fc9123a321dc2959539f977bc8af2e` | feat: v0.3.2 右下角页脚署名改为「开发者:d00944037」，去掉变更文档/开发者日志字样 |
| H2 | docs | `613bb2f` | `613bb2fba9f5c1bc98a8a25d3053702593e1ab72` | docs: v0.3.2 变更文档 + 开发者日志 + nginx 部署指南（六回溯点齐全） |
| H3 | bookkeeping | 本条记录所在提交 | — | chore: 在 CHANGELOG 回填 H2 哈希，闭合回溯链 |

> 验证结论：`node test/capture_title.mjs` → ALL PASS（footer hint=「开发者:d00944037」、整页脚无「变更文档/开发者日志」、徽章 v0.3.2===footer；
> h1=拼豆生成器 / 名牌 token 比对浅深仍全过 / 无页面错误）；回归 `node test/validate.mjs` → PASS（317/317，maxErr 0.005/255）、`capture_theme.mjs` → ALL PASS（徽章版本无关 v0.3.2 一致）。
> `capture_model`/`ui_3d`/`ui_upload` 本次未重跑（页脚文案 chrome 改动，渲染零变更，沿用 v0.3.1 回归结论）。

---

## v0.3.1 — 左上角标题改为「拼豆生成器」琥珀凸起名牌（对齐 HoloSticker）

- **时间点**：2026-12-08 (+0800)
- **变更文档（回溯点）**：[`docs/archive/version/v0-3-1.md`](version/v0-3-1.md)
  - 含：改动原因 / 改动方案 / 最终改动方案 / 改动结果 / 遗留事项 / 风险点
- **改动摘要**：针对「参考 HoloSticker 标题样式，修改左上角标题为 拼豆生成器，不要带移植自xx这些小字」，移植 HoloSticker「琥珀凸起名牌」标题语言（同主按钮）：
  `index.html` h1/`<title>` → **拼豆生成器**，移除 `.sub` 副标题与 `.logo` 圆点；`css/style.css` `.brand h1` 改实心名牌
  （`bg-primary` + `primary-foreground` 字 + `neu-raised-sm` 凸起 + `radius-xl` 大圆角 + `6px/12px` + `600` + `tracking-wide`），浅/深随 token 自适应；移除 `.sub`/`.logo` 及响应式规则。
  `app.js` VERSION → v0.3.1。新增 `capture_title.mjs`（名牌文本/样式/token 比对 + 浅深截图）；`capture_model`/`capture_theme` 徽章断言改版本无关（badge===footer）。
  版本 → v0.3.1（bugfix）。**仅改标题外观，2D/3D 渲染与算法未改**。

### 回溯点文件路径

| 类别 | 路径 |
|---|---|
| 页面/文案 | `index.html`（h1/title → 拼豆生成器；移除 `.sub`/`.logo`；v0.3.1 徽章） |
| 标题样式 | `css/style.css`（`.brand` align center + `.brand h1` 琥珀凸起名牌；移除 `.sub`/`.logo` 及响应式规则） |
| 版本 | `js/app.js`（`VERSION="v0.3.1"`） |
| 测试/留证 | `test/capture_title.mjs`（新增）、`test/capture_model.mjs`/`capture_theme.mjs`（徽章断言版本无关）、`docs/analysis/shots/title_{light,dark}.png`（+ 刷新 `model_*`/`site_*`/`theme_*`） |
| 说明 | `README.md`（产品名 + 版本行 + 标题名牌章节 + 测试/文档列表） |
| 渲染/算法（未改） | `js/core.js`、`js/render.js`、`js/view3d.js` |
| 参考来源 | `HoloSticker/src/components/Sidebar.tsx`（标题名牌）、`HoloSticker/src/index.css`（token） |

### git commit 信息（本版本 commit 位置总结）

| 序 | 类型 | 短哈希 | 完整哈希 | 说明 |
|---|---|---|---|---|
| H1 | code | `316094c` | `316094cc3d26f1144b9235a6fff4f89cd7dd4eaf` | feat: v0.3.1 左上角标题改为「拼豆生成器」琥珀凸起名牌（对齐 HoloSticker，去副标题小字） |
| H2 | docs | `d5929b4` | `d5929b41c14e7c2836608e593bf9626b4265fc8d` | docs: v0.3.1 变更文档 + 开发者日志（六回溯点齐全） |
| H3 | bookkeeping | 本条记录所在提交 | — | chore: 在 CHANGELOG 回填 H2 哈希，闭合回溯链 |

> 验证结论：`node test/capture_title.mjs` → ALL PASS（h1=拼豆生成器 / `<title>` 同步 / 无 `.sub` / 无 `.logo` / 徽章 v0.3.1===footer；
> 名牌 bg=`oklch(0.84 0.08 70)`===`--primary`、fg=`oklch(0.4 0.05 55)`===`--primary-foreground`、凸起双阴影、radius=22.4px、weight 600、padding 6px/12px；深色随 token；无页面错误）；
> 回归 `node test/validate.mjs` → PASS（317/317，maxErr 0.005/255）、`ui_upload.mjs` → ALL PASS、`capture_theme.mjs` → ALL PASS、`ui_3d.mjs` → ALL PASS（GLB 659,388 字节）、`capture_model.mjs` → ALL PASS。

---

## v0.3.0 — 空心/实心豆粒模型可手动切换

- **时间点**：2026-12-08 (+0800)
- **变更文档（回溯点）**：[`docs/archive/version/v0-3-0.md`](version/v0-3-0.md)
  - 含：改动原因 / 改动方案 / 最终改动方案 / 改动结果 / 遗留事项 / 风险点
- **改动摘要**：针对「豆粒需要有空心和实心的两种模型，可以手动切换」，新增「豆粒模型」选择器（实心 / 空心，**默认实心**保持 v0.2.0 观感），2D/3D 同步切换：
  内孔半径 = 外半径 × `HOLE_RATIO=0.5`（两渲染器一致）。2D（`render.js`）实心=填充圆盘、空心=同心双圆 `ctx.fill("evenodd")` 只填环带（内孔透出**所选背景**），
  shade sprite 经 `destination-out`（**不透明源 `#000`**）冲净内孔 + 内缘暗环；3D（`view3d.js`）实心=`CylinderGeometry`、空心=`ExtrudeGeometry`（`Shape` 外圆 + `Path` 内孔，`rotateX(-π/2)` 对齐 Y 轴，内壁法线朝内）。
  实例矩阵/取景/GLB 导出逻辑完全共用（导出空心即空心几何）。`index.html` 加 `#model`；`app.js` `state.model` + 绑定 + 渲染透传 + URL `model=` + `baseName` 追加。
  版本 → v0.3.0。**算法采样（`core.js`）未改**。

### 回溯点文件路径

| 类别 | 路径 |
|---|---|
| 2D 渲染 | `js/render.js`（`HOLE_RATIO` + `makeShadeSprite(style,d,model)` 冲孔 + `renderBeads` evenodd 环带 + 返回 `model`） |
| 3D 渲染 | `js/view3d.js`（`HOLE_RATIO` + `this.model` + `setResult` opts.model + `_makeBeadGeometry` 实心圆柱/空心挤出） |
| 页面/选择器 | `index.html`（`#model` 实心/空心 + v0.3.0 徽章） |
| 交互/状态 | `js/app.js`（`VERSION="v0.3.0"` + `state.model` + `#model` 绑定 + 渲染透传 + URL `model=` + `baseName` 追加） |
| 测试/留证 | `test/capture_model.mjs`、`docs/analysis/shots/model_{2d,3d}_{solid,hollow}.png`（+ 刷新 `site_3d_*`/`site_upload`） |
| 说明 | `README.md`（空心/实心豆粒模型章节 + 使用步骤 3 + URL `model=` + 目录/测试列表） |
| 算法（未改） | `js/core.js` |

### git commit 信息（本版本 commit 位置总结）

| 序 | 类型 | 短哈希 | 完整哈希 | 说明 |
|---|---|---|---|---|
| H1 | code | `56b9da1` | `56b9da18233f56bd68117915d911953d2fb0b3ae` | feat: v0.3.0 空心/实心豆粒模型可手动切换（render+view3d+UI+app+测试+截图） |
| H2 | docs | `33a1189` | `33a1189064481376c7f11e7fe41206ac321aeb9d` | docs: v0.3.0 变更文档 + 开发者日志（六回溯点齐全） |
| H3 | bookkeeping | 本条记录所在提交 | — | chore: 在 CHANGELOG 回填 H2 哈希，闭合回溯链 |

> 验证结论：`node test/capture_model.mjs` → ALL PASS（select 默认实心 / 选项 solid,hollow / 徽章 v0.3.0 / beads=12504；
> 2D 探针 `solidCenter=255,solidEdge=255,hollowCenter=0,hollowHole=0,hollowEdge=255`——空心内孔/孔内完全透明、环带不透明；
> 3D 实心 `CylinderGeometry count=196` / 空心 `ExtrudeGeometry count=1560`（1560>196）；URL `?model=hollow` 直达 `sel=hollow,hollowCenter=0`；无页面错误）；
> 回归 `node test/validate.mjs` → PASS（317/317，maxErr 0.005/255）、`ui_upload.mjs` → ALL PASS、`ui_3d.mjs` → ALL PASS（GLB EXT_mesh_gpu_instancing 659,388 字节）。

---

## v0.2.0 — 页面改为奶油乳胶拟物风格（对齐 HoloSticker）

- **时间点**：2026-12-08 (+0800)
- **变更文档（回溯点）**：[`docs/archive/version/v0-2-0.md`](version/v0-2-0.md)
  - 含：改动原因 / 改动方案 / 最终改动方案 / 改动结果 / 遗留事项 / 风险点
- **改动摘要**：针对「把当前页面的风格改的和 HoloSticker 项目一致」，移植其「奶油乳胶拟物（cream latex neumorphism）」设计语言：
  暖奶油软表面 + 拟物双阴影（`--neu-raised`/`--neu-pressed`）、琥珀 `primary` + 杏色 `apricot` 强调、`oklch()` 原值 token、
  `1rem` 大圆角、Geist Variable 字体本地化（`css/fonts/`，离线）、细瘦主题滚动条、暖色 `repeating-conic-gradient` 棋盘格。
  浅色默认（`:root`）+ 暖可可深色（`.dark`），右上角按钮 / **D** 键切换并持久化（`perlerbeads-theme`）。
  重写 `css/style.css`（保留全部既有类名与功能布局）；`index.html` 加 `#themeToggle`；`js/app.js` `initTheme/applyTheme` + `paintRange`。
  版本 → v0.2.0。**仅改页面外观（chrome），2D/3D 渲染内容与算法未改**。

### 回溯点文件路径

| 类别 | 路径 |
|---|---|
| 主题样式（重写） | `css/style.css`（oklch token + 拟物双阴影 + 圆角/字体/滚动条 + 组件拟物化 + 暖棋盘格；保留类名/布局） |
| 字体（新增/本地化） | `css/fonts/geist-latin-wght-normal.woff2`、`css/fonts/geist-latin-ext-wght-normal.woff2` |
| 页面/切换按钮 | `index.html`（`#themeToggle` 内联 sun/moon SVG + `.topbar-right` + v0.2.0 徽章） |
| 交互/主题逻辑 | `js/app.js`（`VERSION="v0.2.0"` + `initTheme/applyTheme` + D 键焦点守卫 + `paintRange`/`--fill`） |
| 测试/留证 | `test/capture_theme.mjs`、`docs/analysis/shots/theme_{light,dark}.png`（+ 刷新 `site_3d_*`/`site_upload`） |
| 说明 | `README.md`（奶油乳胶拟物风格章节 + 使用步骤 7 + 目录/测试列表） |
| 算法/渲染（未改） | `js/core.js`、`js/render.js`、`js/view3d.js` |

### git commit 信息（本版本 commit 位置总结）

| 序 | 类型 | 短哈希 | 完整哈希 | 说明 |
|---|---|---|---|---|
| H1 | code | `eee044c` | `eee044cfd2e95d98dc821438428848fa1023df7a` | feat: v0.2.0 页面改为奶油乳胶拟物风格（css+fonts+UI+app+测试+截图） |
| H2 | docs | `8d10074` | `8d1007409de78855b99679d0c55e2460e3220eb2` | docs: v0.2.0 变更文档 + 开发者日志（六回溯点齐全） |
| H3 | bookkeeping | 本条记录所在提交 | — | chore: 在 CHANGELOG 回填 H2 哈希，闭合回溯链 |

> 验证结论：`node test/capture_theme.mjs` → ALL PASS（浅色默认 oklch 生效、徽章 v0.2.0、`--radius 1rem`/`--neu-raised` 已加载；
> 点击 → dark + 持久化；D 键 → light；刷新 → dark 持久化；`theme_{light,dark}.png` 目视对齐 HoloSticker）；
> 回归 `node test/validate.mjs` → PASS（317/317，maxErr 0.005/255）、`ui_upload.mjs` → ALL PASS、`ui_3d.mjs` → ALL PASS（GLB EXT_mesh_gpu_instancing 659,388 字节）。

---

## v0.1.2 — 2D/3D 默认背景透明（默认值调整）

- **时间点**：2026-12-08 (+0800)
- **变更文档（回溯点）**：[`docs/archive/version/v0-1-2.md`](version/v0-1-2.md)
  - 含：改动原因 / 改动方案 / 最终改动方案 / 改动结果 / 遗留事项 / 风险点
- **改动摘要**：针对「让 3D 和 2D 的默认背景都是透明」，三处默认值统一改 `transparent`：
  `js/app.js` `state.background`、`index.html` 背景「透明」option 加 `selected`、`js/view3d.js` `this.background`
  （`scene.background=null` + `clearAlpha 0`，renderer `alpha:true`）。预览区 `.canvas-wrap` 棋盘格透出指示透明，
  下载 PNG 含 alpha；深灰/浅色仍可选，URL `background=` 覆盖默认。版本 → v0.1.2。算法/渲染未改。

### 回溯点文件路径

| 类别 | 路径 |
|---|---|
| 默认值（2D/交互） | `js/app.js`（`state.background="transparent"` + URL 示例） |
| 默认值（UI） | `index.html`（透明 option `selected` + v0.1.2 徽章） |
| 默认值（3D） | `js/view3d.js`（`this.background="transparent"`；`_setBackground` 透明分支既有） |
| 透明呈现（未改） | `css/style.css`（`.canvas-wrap` 棋盘格） |
| 测试/留证 | `test/capture_default_bg.mjs`、`docs/analysis/shots/default_bg_{2d,3d}.png` |
| 说明 | `README.md`（默认透明背景章节） |
| 算法/渲染（未改） | `js/core.js`、`js/render.js` |

### git commit 信息（本版本 commit 位置总结）

| 序 | 类型 | 短哈希 | 完整哈希 | 说明 |
|---|---|---|---|---|
| H1 | code | `417bc53` | `417bc5333481a8f45b85f1ac2d100fe91aec1fcf` | fix: v0.1.2 2D/3D 默认背景透明（app+view3d+UI+截图） |
| H2 | docs | `ea5fa8d` | `ea5fa8ddc00eef592095bcea4118852a9740c6f1` | docs: v0.1.2 变更文档 + 开发者日志（回溯点） |
| H3 | bookkeeping | 本条记录所在提交 | — | chore: 在 CHANGELOG 回填 H1/H2 哈希，闭合回溯链 |

> 验证结论：`node test/capture_default_bg.mjs` → ALL PASS（2D select=transparent；
> 3D `{"sel":"transparent","viewerBg":"transparent","sceneBg":true}`；两截图均透出棋盘格）；
> 回归 `node test/validate.mjs` → PASS（317/317，maxErr 0.005/255）、`ui_upload.mjs` → ALL PASS、`ui_3d.mjs` → ALL PASS。

---

## v0.1.1 — 2D/3D 默认都明亮（观感调整）

- **时间点**：2026-12-08 (+0800)
- **变更文档（回溯点）**：[`docs/archive/version/v0-1-1.md`](version/v0-1-1.md)
  - 含：改动原因 / 改动方案 / 最终改动方案 / 改动结果 / 遗留事项 / 风险点
- **改动摘要**：针对「3D 金属鲜艳/塑料暗淡，2D 相反」统一为明亮全彩。2D 金属去压暗（`dark` 0.35→1.0）+
  亮金属环高光 sprite；3D 塑料降 clearcoat（0.6→0.2）/环境镜面（0.9→0.7）、半球光 0.35→0.7 增漫反射；
  风格选项更名「明亮金属/明亮塑料」；版本 → v0.1.1。算法采样未改。

### 回溯点文件路径

| 类别 | 路径 |
|---|---|
| 2D 渲染 | `js/render.js`（`dark=1.0` + 金属 sprite 重写） |
| 3D 渲染 | `js/view3d.js`（半球光 0.7 + 塑料 clearcoat 0.2 / envMapIntensity 0.7 / roughness 0.4） |
| UI/版本 | `index.html`（明亮金属选项 + v0.1.1 徽章）、`js/app.js`（VERSION="v0.1.1"） |
| 测试/留证 | `test/capture_bright.mjs`、`docs/analysis/shots/bright_{2d,3d}_{metal,plastic}.png` |
| 说明 | `README.md`（明亮观感章节） |
| 算法（未改） | `js/core.js` |

### git commit 信息（本版本 commit 位置总结）

| 序 | 类型 | 短哈希 | 完整哈希 | 说明 |
|---|---|---|---|---|
| H1 | code | `a58b343` | `a58b343f58a2bcb85c95d2d8b09146c63768d437` | fix: v0.1.1 2D/3D 默认都明亮（render+view3d+UI+截图） |
| H2 | docs | `96e119a` | `96e119af7ca5003c70ad470236f6e0927667e0df` | docs: v0.1.1 变更文档 + 开发者日志（回溯点） |
| H3 | bookkeeping | 本条记录所在提交 | — | chore: 在 CHANGELOG 回填 H1/H2 哈希，闭合回溯链 |

> 验证结论：四组合截图（2D/3D × metal/plastic）均明亮全彩；
> 回归 `node test/validate.mjs` → PASS（317/317，maxErr 0.005/255）、`ui_upload.mjs` → ALL PASS、`ui_3d.mjs` → ALL PASS。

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