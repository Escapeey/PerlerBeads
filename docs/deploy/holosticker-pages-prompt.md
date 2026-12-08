# 部署 · HoloSticker 上线提示词（可复用）

**用途**：把下面整段提示词粘到「在 HoloSticker 仓库（`C:\Users\d00944037\workspace\HoloSticker`）里打开的另一个 Claude Code 会话」，让它把 HoloSticker 挂到 GitHub Pages（真实地址 `https://escapeey.cn/HoloSticker/`）并激活 `escapeey.cn` 根导航页里它的卡片。提示词自带完整上下文，那个会话**无需** PerlerBeads 本次对话。

**事实快照核对时间**：2026-12-08（HoloSticker **v0.10.6**，`origin/main` 已同步，dist 未入库，无客户端路由，已有 `ci.yml`/`release.yml`）。若版本/仓库状态变化，提示词里「已核实事实」段需相应更新。

**相关文件**：
- 域名架构与 Pages 细节：[`github-pages.md`](github-pages.md)
- 根导航页参考副本：[`site-root-index.html`](site-root-index.html)

---

## 提示词（整段复制）

```text
任务:把 HoloSticker 挂到 GitHub Pages 公网托管,并激活 escapeey.cn 根导航页里它的卡片。
工作目录:C:\Users\d00944037\workspace\HoloSticker(已上库,origin/main 同步,版本 0.10.6)。

【已核实事实,直接用,别重复猜】
- 远程 https://github.com/Escapeey/HoloSticker.git,分支 main。
- Vite 8 + React 19 + TS;build 脚本 `tsc -b && vite build`;vite.config.ts 未设 base(默认 '/'),outDir 默认 dist。
- dist 被 .gitignore 忽略、未入库;依赖里没有 react-router,src 无 BrowserRouter/HashRouter/useNavigate → 无客户端路由,子路径托管只需处理 vite base,不用管 router basename。
- 已有 .github/workflows/ci.yml 与 release.yml(别动它们);根目录无 .nojekyll;无 docs/deploy。
- 文档纪律与 PerlerBeads 同构:docs/archive/CHANGELOG.md + docs/archive/version/vX-Y-Z.md,六回溯点(改动原因/方案/最终方案/结果/遗留/风险),commit 链 H1代码→H2文档→H3回填hash。

【域名架构——关键,别破坏】
- escapeey.cn 的 apex 由「用户级 Pages 仓库 Escapeey/Escapeey.github.io」根目录的 CNAME 文件持有。所有项目站因此挂在 escapeey.cn/<RepoName>/。
- 所以 HoloSticker 上线后的真实地址是 https://escapeey.cn/HoloSticker/(不是 github.io)。
- 绝不要删/改 Escapeey.github.io 的 CNAME 或关它的 Pages(否则整个域名退回 escapeey.github.io,大陆不可达)。本任务只允许改它的根 index.html(见末尾导航页步骤)。
- *.github.io 在中国大陆网络常被 DNS 污染/阻断(curl 000);自定义域名 escapeey.cn 正常。验证一律用 escapeey.cn。

【base 注意——保住现有 nginx 局域网托管】
- HoloSticker 同时被本机 nginx 以根路径 served 在局域网 IP:8081(base '/')。不要把 vite.config.ts 的 base 永久改成 /HoloSticker/,否则 nginx 根托管与本地 dev 全 404。
- 只在「Pages 构建」这一步传 --base=/HoloSticker/,vite.config 保持默认。

【部署:首选 GitHub Actions 自动构建+发布(dist 不入库,push 即上线)】
1. 新增 .github/workflows/pages.yml(标准骨架,按需微调 node 版本):
   name: Deploy Pages
   on: { push: { branches: [main] }, workflow_dispatch: {} }
   permissions: { contents: read, pages: write, id-token: write }
   concurrency: { group: pages, cancel-in-progress: true }
   jobs:
     build:
       runs-on: ubuntu-latest
       steps:
         - uses: actions/checkout@v4
         - uses: actions/setup-node@v4
           with: { node-version: 22, cache: npm }
         - run: npm ci
         - run: npm run build -- --base=/HoloSticker/   # npm 把 --base 追加到脚本末尾的 vite build 上
         - uses: actions/configure-pages@v5
         - uses: actions/upload-pages-artifact@v3
           with: { path: dist }
     deploy:
       needs: build
       runs-on: ubuntu-latest
       environment: { name: github-pages, url: '${{ steps.deployment.outputs.page_url }}' }
       steps:
         - id: deployment
           uses: actions/deploy-pages@v4
   (Actions artifact 部署不跑 Jekyll,无需 .nojekyll。)
2. 启用 Pages 为 workflow 模式:API `POST /repos/Escapeey/HoloSticker/pages` body {"build_type":"workflow"}(若已存在用 PUT)。首个 deploy-pages 运行也会自动启用。
3. 提交并推送 pages.yml → Actions 自动构建发布。查运行:仓库 Actions 页,或 `GET /repos/Escapeey/HoloSticker/actions/runs`。
备选(若不想用 Actions):本地 `npm run build -- --base=/HoloSticker/` → `git add -f dist` → 提交 → API 启用 Pages source main /dist(deploy from branch)。缺点:每版把 ~29MB 构建产物塞进 git。首选 Actions。

【验证(用 escapeey.cn)】
- curl -s -o /dev/null -w "%{http_code}\n" https://escapeey.cn/HoloSticker/        # 期望 200
- curl -s https://escapeey.cn/HoloSticker/ | grep -oE '<title>[^<]*'              # 确认是 HoloSticker
- 抽查一个构建产物 JS/CSS 的 content-type 与 200(子路径资源不 404 = base 正确)。
- 若 000/超时:大陆网络波动,重试;api.github.com 通常稳。

【激活根导航页卡片(HoloSticker 上线后)】
- 参考副本在 C:\Users\d00944037\workspace\PerlerBeads\docs\deploy\site-root-index.html(即当前 escapeey.cn/ 部署内容),先读它。
- 把 HoloSticker 那张卡片从 soon 改 live:外层 <div class="card soon" aria-disabled="true"> 换成 <a class="card live" href="./HoloSticker/">;badge soon「即将上线」→ badge live「已上线」;底部 <span class="go muted">建设中</span> → <span class="go">打开 →</span>;desc 去掉「正在上库,敬请期待」,按实际功能写一句(3D 实时预览 / 导出 PNG·GIF 等)。PerlerBeads 卡片与页脚 开发者:d00944037 不动。
- 用 Git Data API 改 Escapeey/Escapeey.github.io(别 clone,35MB 弱网会重置):
  a) GET 当前 main tip 与根 tree SHA(别硬编码,可能已变)。
  b) POST /git/blobs 传新 index.html(base64)。
  c) POST /git/trees,base_tree=当前根 tree SHA,tree 里只覆盖 index.html(CNAME/.nojekyll 自动保留)。
  d) POST /git/commits,message 说明卡片激活,parents=[当前 tip]。
  e) PATCH /git/refs/heads/main 指向新 commit。
- 验证 https://escapeey.cn/ 仍 200、HoloSticker 卡片显示「已上线」且 href=./HoloSticker/、PerlerBeads 卡片不变。

【凭据 / 网络 / 安全】
- 本机无 gh CLI、无 GH_TOKEN 环境变量;git credential.helper=manager(GCM)提供凭据。取 token(绝不打印本体):
  export GCM_INTERACTIVE=Never GIT_TERMINAL_PROMPT=0
  cred=$(printf "protocol=https\nhost=github.com\n\n" | git credential fill 2>/dev/null)
  token=$(printf "%s\n" "$cred" | sed -n 's/^password=//p')
  # 只 echo ${#token} 确认长度(应 40);curl 用 -H "Authorization: Bearer $token" -H "Accept: application/vnd.github+json"
- github.com:443 偶发 Connection reset/超时:push 失败就重试(可循环 3~4 次);仓库可设 http.version=HTTP/1.1、http.postBuffer=524288000 缓解。api.github.com 通常快而稳,大改动优先走 API。
- 禁止 force-push;禁止动 nginx;外发动作(推送/改公开仓库)本任务已获用户授权,可直接执行,但每步先看清目标再改。

【回溯纪律 + 提交规范】
- 沿用 HoloSticker 自己的 docs/archive/CHANGELOG.md 与版本文档纪律。Pages 托管属 ops/部署(不改站点渲染代码)→ 记 ops 条目、通常不 bump 站点版本;若改了渲染代码才按 mid/bugfix bump。新增 docs/deploy/github-pages.md 记录地址/base/Actions/验证/导航页激活(可参考 PerlerBeads 同名文件)。
- 每个 git commit message 结尾加:
  Co-Authored-By: Claude Code <noreply@anthropic.com>
- 完成后报告:真实地址 https://escapeey.cn/HoloSticker/、验证结果、导航页卡片已激活、相关 commit hash、遗留/风险(如未强制 HTTPS)。
```

---

## 设计要点（为什么这么写）

- **首选 GitHub Actions**：HoloSticker 是 Vite 构建项目且 `dist` 被 gitignore，Actions 让 dist 不入库、`git push` 即自动构建上线，契合既有「改完即上线」工作流；备选「commit dist + deploy from branch」会把 ~29MB 产物塞进 git，仅作 fallback。
- **base 只在 Pages 构建时传 `--base=/HoloSticker/`**，不永久改 `vite.config.ts`——保住本机 nginx 的 8081 根托管与本地 dev（两者都用 base `/`）。
- **无客户端路由**（依赖无 react-router）→ 子路径托管只需 vite base，无需 router basename，比一般有路由的 SPA 简单。
- **域名架构护栏**：提示词明确禁止碰 `Escapeey.github.io` 的 CNAME / Pages、禁止 force-push、禁止动 nginx，只允许改根导航页那张卡片，避免误伤 `escapeey.cn/PerlerBeads/`。
- **同机可读写参考文件**：另一会话与本机同文件系统，能直接读 `github-pages.md` 与 `site-root-index.html`，域名架构与卡片改法不会跑偏。