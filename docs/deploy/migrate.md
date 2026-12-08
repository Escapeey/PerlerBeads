# 迁移 · 把网站部署到别的主机

需求：**「如果要通过别的主机来配置这个网站，该怎么迁移」**。
PerlerBeads 是**零依赖纯静态站点**（Three.js / 字体 / 预设素材全部本地化，无 CDN、无构建、无后端），
迁移本质 = **① 拿到站点文件 → ② 用静态服务器（nginx 等）指向它 → ③ 放行端口**。下面分「取文件 / 新主机托管 / 验证」三步，含 Windows 与 Linux 两种目标。

## 0. 先决条件与注意

- **GitHub 远端当前为 v0.3.1**（`https://github.com/Escapeey/PerlerBeads.git`），本地已到 **v0.3.2**（页脚署名）。
  直接 `git clone` 拿到的是 **v0.3.1（旧页脚）**。要 v0.3.2：先在本机 `git push`，或改用「拷贝文件夹」方式。
- **站点最小 footprint ≈ 18.5 MB**：`index.html` + `css/` + `js/`（含 `js/vendor` Three.js）+ `assets/`（预设素材 17 MB）+ `tools/`。
  `docs/`（分析截图/归档）、`test/`、`.git/` **托管时不需要**（整仓库 258 MB 主要是这些）。
- **HoloSticker**（若要一并迁移）：Vite/React 应用，`dist/`（29 MB，已构建）即静态产物；拷 `dist/` 即可，无需在新主机装 Node。
  其 `dist` 用**绝对根路径**，必须挂某个根（独立端口/独立域名），不能塞子路径。PerlerBeads 用相对路径，根/子路径皆可。

## 1. 取得站点文件（任选其一）

### 方式 A：git clone（推荐，带版本管理）
```bash
git clone https://github.com/Escapeey/PerlerBeads.git
# 注意：远端当前 v0.3.1；要 v0.3.2 需先在源主机 git push
```

### 方式 B：拷贝文件夹（拿到本地最新 v0.3.2）
- 整目录拷：`C:\Users\d00944037\workspace\PerlerBeads`（258 MB，含历史/文档）。
- 或**只拷托管必需**（≈18.5 MB）：`index.html`、`css/`、`js/`、`assets/`、`tools/`。
- 跨机传输：`scp -r` / rsync / U 盘 / 网盘 / 压缩 zip 均可。
  ```bash
  # 例：从源主机推到新主机（Linux 目标）
  scp -r index.html css js assets tools user@NEW_HOST:/var/www/PerlerBeads/
  ```
- HoloSticker：拷 `C:\Users\d00944037\workspace\HoloSticker\dist` → 新主机某目录（如 `/var/www/HoloSticker`）。

## 2. 在新主机上托管

### 2A. 目标 = 另一台 Windows PC（局域网）
1. 下载 nginx Windows zip（`https://nginx.org/download/nginx-1.30.8.zip`），解压到如 `C:\nginx\nginx-1.30.8\`。
2. 站点文件放到如 `C:\www\PerlerBeads`、`C:\www\HoloSticker\dist`。
3. 写 `conf\sites.conf`（**把 root 与 include 路径改成新主机实际路径**）：
   ```nginx
   worker_processes 1;
   events { worker_connections 1024; }
   http {
       include      C:/nginx/nginx-1.30.8/conf/mime.types;   # 改为新主机 nginx 路径
       default_type application/octet-stream;
       types { application/javascript mjs; }
       sendfile on;
       server {
           listen 8080; server_name _;
           root C:/www/PerlerBeads;                          # 改为新主机站点路径
           index index.html;
           location ~ /\. { deny all; }
           location / { try_files $uri $uri/ /index.html; }
       }
       server {
           listen 8081; server_name _;
           root C:/www/HoloSticker/dist;                     # 改为新主机 HoloSticker dist
           index index.html;
           location ~ /\. { deny all; }
           location / { try_files $uri $uri/ /index.html; }
       }
   }
   ```
4. 启动 + 放行防火墙（**管理员**终端）：
   ```bat
   cd C:\nginx\nginx-1.30.8
   nginx.exe -p C:/nginx/nginx-1.30.8/ -c conf/sites.conf
   netsh advfirewall firewall add rule name="PerlerBeads-8080" dir=in action=allow protocol=TCP localport=8080
   netsh advfirewall firewall add rule name="HoloSticker-8081" dir=in action=allow protocol=TCP localport=8081
   ```
5. `ipconfig` 查新主机 IPv4 → `http://<新IP>:8080/`、`:8081/`。
   （仍要注意访客 WiFi 客户端隔离问题，见 `nginx.md`。）

### 2B. 目标 = Linux 云服务器 / VPS（公网，推荐让外人稳定访问）
以 Ubuntu/Debian 为例：
```bash
sudo apt update && sudo apt install -y nginx git
# 取文件
sudo mkdir -p /var/www/PerlerBeads /var/www/HoloSticker
sudo git clone https://github.com/Escapeey/PerlerBeads.git /var/www/PerlerBeads   # 或 scp 拷贝
# HoloSticker：把 dist 内容放到 /var/www/HoloSticker（scp 拷贝）
sudo chown -R www-data:www-data /var/www/PerlerBeads /var/www/HoloSticker
```
写 `/etc/nginx/conf.d/sites.conf`（Linux 主配置已在 http 块 include mime.types，这里无需再 include）：
```nginx
server {
    listen 8080; server_name _;
    root /var/www/PerlerBeads; index index.html;
    location ~ /\. { deny all; }
    location / { try_files $uri $uri/ /index.html; }
}
server {
    listen 8081; server_name _;
    root /var/www/HoloSticker; index index.html;
    location ~ /\. { deny all; }
    location / { try_files $uri $uri/ /index.html; }
}
```
```bash
sudo nginx -t && sudo systemctl reload nginx
# 系统防火墙
sudo ufw allow 8080/tcp && sudo ufw allow 8081/tcp
```
- **云安全组**：在云厂商控制台放行入站 TCP 8080/8081（这一步常被漏，系统防火墙放行还不够）。
- **公网 IP**：云控制台查看，或 `curl -s ifconfig.me`。访问 `http://<公网IP>:8080/`、`:8081/`。
- 可选：绑域名 + HTTPS（`sudo apt install certbot python3-certbot-nginx; sudo certbot --nginx -d your.domain`）。
- 若只想托管 PerlerBeads 一个站，可只用 8080（或 80）那个 server 块。

## 3. 验证（新主机上）
```bash
curl -s -o /dev/null -w "PerlerBeads HTTP %{http_code}\n" http://127.0.0.1:8080/
curl -s -o /dev/null -w "HoloSticker HTTP %{http_code}\n" http://127.0.0.1:8081/
curl -s -o /dev/null -w "js MIME %{content_type}\n" http://127.0.0.1:8080/js/app.js   # 应为 application/javascript
```
- PerlerBeads 首页 `<title>拼豆生成器 · PerlerBeads</title>`；HoloSticker `<title>Holosticker — 全息贴纸工作室</title>`。
- 再用**另一台设备**（同网段/公网）打开 `http://<新主机IP>:8080/` 确认外人可达。

## 4. 更省事的替代：静态托管平台（无需自己管主机）
PerlerBeads 纯静态，可直接丢到 **GitHub Pages / Vercel / Netlify / Cloudflare Pages**，几分钟拿到公网 URL，免防火墙/免运维：
- GitHub Pages：仓库 Settings → Pages → 选分支/目录。PerlerBeads 相对路径，挂在 `https://<user>.github.io/PerlerBeads/` 子路径也能跑。
- HoloSticker 若上 Pages 子路径，需 `vite build --base=/仓库名/` 重构建（绝对根路径限制）；独立域名/根则不用。
- 这类平台适合「只要别人能打开」，比迁移 nginx 到一台新主机更轻。

## 迁移检查清单
- [ ] 站点文件到位（clone 注意 v0.3.1/v0.3.2 差异；或拷贝本地最新）
- [ ] nginx `root` / `include mime.types` 路径已改成新主机实际路径
- [ ] HoloSticker 挂在独立根（独立端口/域名），PerlerBeads 根/子路径均可
- [ ] 端口未被占用 + 系统防火墙放行 +（云）安全组放行
- [ ] 用新主机 IP（`ipconfig` / `ip addr` / 云控制台）访问验证
- [ ] 另一台设备实测可达（局域网注意访客隔离；公网注意安全组）