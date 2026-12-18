# 腾讯云定时同步

> 类型：指南 ｜ 状态：维护中 ｜ 适用版本：全部版本 ｜ 更新：2026-12-18 ｜ 读者：网站维护者

静态站点同步不管理城通下载跳转服务；该服务单独按[城通网盘下载跳转](ctfile-download.md)维护。下面的下载地址检查仍以 GitHub 官方链接为准，页面保留 GitHub 备用链接。

## 发布与验收

1. GitHub 每小时第 17 和 47 分钟检查软件与插件的正式 Release、两个签名目录和 main 提交。输入不变就跳过构建。推送到 main 或手动运行 Deploy website to Pages 会强制构建。调度和缓存可能延迟。
2. 按[发布流程](release.md)校验下载信息和插件 ZIP，分别构建并测试 Pages 子路径和正式域名根路径。正式商店须包含每个独立插件的下载地址和摘要。旧组合包仅保留网站兼容下载。若插件先于签名目录发布，等待下轮重试。
3. Pages 公开分发 [发布清单](https://lanpropro.github.io/DD_Monitor_Website/sync/current.json) 和以 SHA-256 命名的静态 ZIP。安装程序和插件的 GitHub Releases 地址仍是数据源和备用链接；已在 `docs/data/ctfile-mirrors.json` 登记的资产会额外显示城通跳转地址，服务不可用时页面仍保留 GitHub 链接。只有商店目录带独立 Ed25519 签名，官网包的信任来源是 Pages HTTPS 和发布仓库权限。
4. 每 5 分钟拉取清单，按摘要复用本机媒体。检查包摘要、站点根路径、双备案、下载地址、目录签名、批次和时效后切换 live。通过本机 HTTPS 逐字节核对首页、下载页、插件目录、两个签名目录与公安图标。失败时恢复旧链接。成功后保留上一个版本。

慢速线路上的 ZIP 下载按包摘要保存为状态目录下的 `.part`。每轮最多尝试 6 次，每次最长 40 秒，下一轮仍可续传相同摘要的包。新摘要出现时丢弃前一包的残片。校验失败不切换，完整包再次下载时从头校验。

## 首次安装

服务器需有 Python 3.12、curl、OpenSSL 3 和 systemd。仅安装人工审核过的 deployment 文件。同步服务不会从发布包执行或更新自己的脚本。使用独立无登录系统用户 ddmonitor-sync，由 root 管理脚本和单元文件。

- 安装 pull.py 到 `/usr/local/lib/ddmonitor-sync/`，将同目录的 service 和 timer 安装到 `/etc/systemd/system/`。运行 `systemd-analyze verify ddmonitor-sync.service ddmonitor-sync.timer` 和 `systemctl daemon-reload`。
- 建立归属该用户、模式 0755 的 `/var/lib/ddmonitor-sync`，将其 live 链接指向原有健康版本的绝对路径，保留原版本。原子替换 Nginx 使用的 current 软链接，使其指向 live。确认 HTTPS 可读。
- 手动启动一次服务，确认日志、清单和公网一致后执行 `systemctl enable --now ddmonitor-sync.timer`。以后修改脚本或单元需重新审核安装。

## 运行检查与回退

```sh
systemctl list-timers ddmonitor-sync.timer
journalctl -u ddmonitor-sync.service -n 30 --no-pager
cat /var/lib/ddmonitor-sync/installed.json
readlink -f /var/www/ddmonitor/current
```

核对 installed.json 的 revision、commit 和 sha256 与 Pages 清单相同。若旧版本仍在服务，先看 Actions 和日志，检查 Pages 连通性、签名批次和系统时间。修复后运行 `systemctl start ddmonitor-sync.service`。

手动回退时先停用 timer，等待正在运行的服务退出。将下方 GOOD 指向已核验的上一版绝对目录，确认两份签名目录仍在有效期内。

```sh
set -eu
systemctl disable --now ddmonitor-sync.timer
systemctl is-active --quiet ddmonitor-sync.service && exit 1
test -f "${GOOD:?}/index.html"
ln -s "$GOOD" /var/www/ddmonitor/.rollback
mv -Tf /var/www/ddmonitor/.rollback /var/www/ddmonitor/current
```

核对公网后修复发布来源并重新发布。恢复自动化前先将 current 切回 live，确认新一轮服务与 HTTPS 检查通过，再启用 timer。
