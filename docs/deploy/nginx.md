# 部署 · nginx 双站点托管（PerlerBeads + HoloSticker）

需求：**「通过 nginx 托管分配一个 IP，我要让其他人能打开，这 IP 下挂载两个页面，包括当前项目和 HoloSticker 项目」**。
用 nginx 在本机局域网 IP 上同时托管两个站点（同一 IP、两个端口，各自根目录）。

## 访问地址（本机局域网 IP）

| 站点 | 地址 | 根目录 |
|---|---|---|
| 拼豆生成器 PerlerBeads（当前项目） | `http://7.247.251.30:8080/` | `C:/Users/d00944037/workspace/PerlerBeads` |
| HoloSticker 全息贴纸工作室 | `http://7.247.251.30:8081/` | `C:/Users/d00944037/workspace/HoloSticker/dist` |

- 本机 IP：`7.247.251.30`（掩码 `255.255.254.0`，网关 `7.247.250.1`，当前网络 `Huawei-Guest`）。IP 随网络变化，换网后用 `ipconfig` 重查。
- 为何用**两个端口**而非同一端口子路径：HoloSticker 的 `dist` 以**绝对根路径**引用资源（`/assets/…`、`/presets/…`，`vite.config.ts` 未设 `base`），必须挂在某个根；PerlerBeads 用相对路径。两者各占一个端口根目录最稳妥，无需重新构建。

## nginx 安装与配置

- 版本：**nginx 1.30.8（stable，Windows）**，官方 `https://nginx.org/download/nginx-1.30.8.zip`。
- 安装目录：`C:/Users/d00944037/nginx/nginx-1.30.8/`（解压自 zip）。
- 站点配置：`conf/sites.conf`（本仓库留存副本 [`nginx-sites.conf`](nginx-sites.conf)）。
- MIME：`mime.types` 已含 `application/javascript js` / `font/woff2`；配置另补 `application/javascript mjs`。
- 隐藏文件防护：`location ~ /\. { deny all; }`（不暴露 `.git` 等）。

## 启动 / 停止 / 重载

```bash
cd C:/Users/d00944037/nginx/nginx-1.30.8
# 启动（后台运行）
nginx.exe -p C:/Users/d00944037/nginx/nginx-1.30.8/ -c conf/sites.conf
# 校验配置
nginx.exe -p C:/Users/d00944037/nginx/nginx-1.30.8/ -c conf/sites.conf -t
# 停止
nginx.exe -p C:/Users/d00944037/nginx/nginx-1.30.8/ -s stop
# 重载配置
nginx.exe -p C:/Users/d00944037/nginx/nginx-1.30.8/ -s reload
```

## 让其他人能打开（关键：防火墙 + 网络）

本机访问已验证 OK（`http://7.247.251.30:8080/`、`:8081/` 均 HTTP 200）。**他人访问还需两步**：

1. **放行 Windows 防火墙入站**（需**管理员**终端；当前会话非管理员，无法代为执行）：

   ```bat
   netsh advfirewall firewall add rule name="PerlerBeads-nginx-8080" dir=in action=allow protocol=TCP localport=8080
   netsh advfirewall firewall add rule name="HoloSticker-nginx-8081" dir=in action=allow protocol=TCP localport=8081
   ```

   或按程序放行（覆盖 nginx 所有端口）：

   ```bat
   netsh advfirewall firewall add rule name="nginx" dir=in action=allow program="C:\Users\d00944037\nginx\nginx-1.30.8\nginx.exe" enable=yes
   ```

2. **网络须允许客户端互访**：当前网络为 `Huawei-Guest`（公用配置文件）。**访客 WiFi 通常开启「客户端隔离」**，即使防火墙放行，同网段其他设备也可能无法访问本机。若放行后他人仍打不开，需换到允许互访的网络（如普通路由 LAN / 手机热点），或改用内网穿透/公网部署。

## 验证（本机）

- `http://localhost:8080/` → `<title>拼豆生成器 · PerlerBeads</title>`，页脚 `开发者:d00944037`，`js/app.js` → `application/javascript`。
- `http://localhost:8081/` → `<title>Holosticker — 全息贴纸工作室</title>`，`assets/index-*.css` → `text/css`、`assets/index-*.js` → `application/javascript`。
- `http://7.247.251.30:8080/`、`http://7.247.251.30:8081/` → HTTP 200（nginx 监听 `0.0.0.0`，局域网可达）。
- `/presets/` 目录返回 403 为正常（关闭目录列表，单个预设文件仍可加载）。

## HoloSticker 重新构建（如需更新）

```bash
cd C:/Users/d00944037/workspace/HoloSticker
npm run build      # tsc -b && vite build → dist/
```

构建产物 `dist/` 即 nginx 8081 根目录；更新后无需改 nginx（静态文件直接生效）。