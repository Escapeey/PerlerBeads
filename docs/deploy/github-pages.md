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

## 备注 / 风险

- **github.io 不可达**：大陆网络对 `*.github.io` 常有阻断；本站靠自定义域名 `escapeey.cn` 规避。他人若在海外，github.io 与 escapeey.cn 均可达。
- **整仓库公开**：仓库本就 public，Pages 从根服务会把 `docs/`、`test/` 等也一并公开（与 github.com 上浏览仓库一致，无额外暴露）；`.git` 不被 Pages 服务。
- **站点体积**：工作树 ≈214 MB（含 docs 截图），低于 Pages 1 GB 软上限；带宽 100 GB/月软上限，个人分享足够。
- **强制 HTTPS** 未开（见上），建议勾选 Enforce HTTPS。