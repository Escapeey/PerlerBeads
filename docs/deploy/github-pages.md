# 部署 · GitHub Pages（PerlerBeads 公网托管）

需求：**「直接挂在 `https://<user>.github.io/PerlerBeads/`，先不管 HoloSticker（待会上库后也挂 GitHub）」**。
PerlerBeads 零依赖纯静态，直接用 GitHub Pages「Deploy from a branch」托管，免服务器/免运维。

## 访问地址（实际）

| 地址 | 状态 | 说明 |
|---|---|---|
| **`https://escapeey.cn/PerlerBeads/`** | ✅ HTTP 200（推荐） | 账号绑定了**自定义域名 `escapeey.cn`**（账号级验证域名，非仓库 CNAME 文件），Pages 自动用它 |
| `http://escapeey.cn/PerlerBeads/` | ✅ HTTP 200 | 同上（未强制 HTTPS） |
| `https://escapeey.github.io/PerlerBeads/` | ⚠️ 本机网络 000 不可达 | **github.io 在中国大陆网络常被 DNS 污染/阻断**；自定义域名 `escapeey.cn` 不受影响，故用前者 |

- **自定义域名**：`escapeey.cn`，HTTPS 证书已签发（`approved`，覆盖 `escapeey.cn`，有效期至 **2027-02-11**）。
- **`https_enforced: false`**：当前 http 不自动跳 https。如需强制 HTTPS：仓库 **Settings → Pages → 勾选「Enforce HTTPS」**（或 API `PUT /repos/Escapeey/PerlerBeads/pages` `{"https_enforced":true}`）。
- 仓库无 `CNAME` 文件 → 域名是**账号级**配置（GitHub 账号 Settings → Pages 的验证域名），对本仓库 Pages 生效。

## 托管配置

- **来源**：`Deploy from a branch`（`build_type: legacy`），分支 **`main`**，目录 **`/`（根）**。
- **`.nojekyll`**：仓库根新增空文件 `.nojekyll`，**绕过 Jekyll**，按纯静态原样服务（避免 Jekyll 处理/忽略下划线文件等意外）。
- **子路径安全**：站点全部相对路径——`css/style.css`、importmap `./js/vendor/…`、脚本 `js/…`、预设 `assets/presets/`、字体 `url(fonts/…)`；
  URL 参数走 `location.search`（与路径无关）。故挂在 `/PerlerBeads/` 子路径下资源解析正确，**无需改任何代码**。
- **启用方式**：GitHub REST API `POST /repos/Escapeey/PerlerBeads/pages`，body `{"source":{"branch":"main","path":"/"}}`（用本机存储的 git 凭据鉴权，HTTP 201）。
  等价 UI：仓库 **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / `/ (root)` → Save**。

## 更新流程（改完即上线）

```bash
# 在源主机改代码 → 提交 → 推送
git push origin main
# GitHub Pages 自动重建（约 1 分钟），https://escapeey.cn/PerlerBeads/ 即更新
```
- 重建状态查：`GET /repos/Escapeey/PerlerBeads/pages`（`status: built` 即完成）；或仓库 **Actions** 页看 `pages-build-deployment` 运行。
- 静态文件直接生效，无需手动刷新 CDN（Pages 自带缓存，偶有 1–2 分钟延迟）。

## 验证

```bash
curl -s -o /dev/null -w "HTTP %{http_code}\n" https://escapeey.cn/PerlerBeads/                 # 200
curl -s https://escapeey.cn/PerlerBeads/ | grep -oE 'footerVersion">[^<]*'                    # v0.3.2
curl -s -o /dev/null -w "js %{content_type}\n" https://escapeey.cn/PerlerBeads/js/app.js       # application/javascript
curl -s -o /dev/null -w "preset %{http_code}\n" https://escapeey.cn/PerlerBeads/assets/presets/DeepSeek.jpg  # 200
```
- 首页 `<title>拼豆生成器 · PerlerBeads</title>`，页脚左「PerlerBeads v0.3.2」、右「开发者:d00944037」。
- 内置素材 / 上传 / 2D / 3D / 下载 PNG / 导出 GLB 均纯前端，Pages 下照常工作（无后端依赖）。

## HoloSticker（待会上库后同样挂 Pages）

- HoloSticker 是 Vite/React，`dist` 用**绝对根路径**（`/assets/…`，`vite.config.ts` 未设 `base`）。
- 挂 Pages **子路径** `https://escapeey.cn/HoloSticker/` 需重构建：`vite build --base=/HoloSticker/`（或在 `vite.config.ts` 设 `base:'/HoloSticker/'`），否则资源 404。
- 若给 HoloSticker 独立自定义域名/根，则不用改 base。
- 上库 + 构建后，同样 `POST /repos/Escapeey/HoloSticker/pages`（或 UI）启用，source 选 `main` `/`（或把 `dist` 作为 Pages 目录/用 Actions 部署）。

## 根域名 repurpose：博客下线 → 工具导航页（2026-12-08）

需求：**「把 `https://escapeey.cn/` 博客下线，域名以后用来做这些生成器工具」**。

- **域名绑定位置**：`escapeey.cn` 由**用户级 Pages 仓库 `Escapeey/Escapeey.github.io`** 的 `CNAME` 持有（apex）。
  工具站 `escapeey.cn/PerlerBeads/` 能用此域名，正因该用户级仓库持有 apex —— **故不能删 CNAME / 关 Pages**，否则工具退回 `escapeey.github.io`（大陆不可达）。
- **做法**：保留该仓库 Pages + `CNAME escapeey.cn`，把根目录博客内容整体替换为**工具导航页** `index.html` + `.nojekyll`；
  博客全部文件（`archives/ post/ css/ js/ img/ sw.js sitemap.xml atom.xml manifest.json …`）在一个提交里移除，**git 历史完整保留可恢复**（博客源另见 `Escapeey/hexo-source-Repo`）。
- **实现（Git Data API，避免 35 MB clone 在弱网被重置）**：复用 `CNAME` blob `8d43c66`，新建 landing `index.html` blob `d390e27` + 空 `.nojekyll` blob `e69de29`，
  新 tree `f53bd68`（仅 3 文件），commit **`873e4d52af53236652a79bb24180a9e1ed7ffb1f`**（parent `2551cb9`），`PATCH refs/heads/main`。
- **导航页**：奶油乳胶拟物（与 PerlerBeads/HoloSticker 同族 oklch token），卡片「拼豆生成器 PerlerBeads（已上线）→ `./PerlerBeads/`」「全息贴纸工作室 HoloSticker（即将上线）」，页脚 `开发者:d00944037`。部署参考副本 [`site-root-index.html`](site-root-index.html)。
  **2026-12-09 更新**（经 Git Data API 提交 `35eda13`，线上已验证）：名称「灵感工坊」（`<title>` 同）、第二行去掉「Escapeey · 」、HoloSticker 卡片改名「全息贴纸生成器」并已上线（→ `./HoloSticker/`）、页脚 `开发者:Veyr`；参考副本已同步。
- **结果（已验证）**：`https://escapeey.cn/` → 工具导航页（HTTP 200，`<title>Escapeey · 生成器工具`）；旧博客路径 `/post/ /archives/ /sw.js /atom.xml` → 404；`https://escapeey.cn/PerlerBeads/` 仍 v0.3.2；`cname` 不变。
- **恢复博客**：`Escapeey.github.io` 仓库 `git reset --hard 2551cb9`（或 revert `873e4d52`）即还原；域名/CNAME 始终未动。

## 备注 / 风险

- **github.io 不可达**：大陆网络对 `*.github.io` 常有阻断；本站靠自定义域名 `escapeey.cn` 规避。他人若在海外，github.io 与 escapeey.cn 均可达。
- **整仓库公开**：仓库本就 public，Pages 从根服务会把 `docs/`、`test/` 等也一并公开（与 github.com 上浏览仓库一致，无额外暴露）；`.git` 不被 Pages 服务。
- **站点体积**：工作树 ≈214 MB（含 docs 截图），低于 Pages 1 GB 软上限；带宽 100 GB/月软上限，个人分享足够。
- **强制 HTTPS** 未开（见上），建议勾选 Enforce HTTPS。
- **旧博客 PWA 缓存**：博客曾注册 `sw.js`（Service Worker）。已移除该文件、导航页不再注册它；曾访问过博客的浏览器若装有旧 SW，可能短暂看到缓存博客，待 SW 更新即恢复。如需立即清除，可临时放一个自卸载的 `sw.js`（`self.registration.unregister()`）覆盖一版。