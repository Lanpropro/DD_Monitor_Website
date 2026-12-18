# 城通网盘下载跳转

> 类型：指南 ｜ 状态：维护中 ｜ 适用版本：全部版本 ｜ 更新：2026-12-18 ｜ 读者：网站维护者

## 目的与边界

官网的下列载入口返回 `307` 跳转到城通网盘临时地址，文件实际由城通平台传输：

```text
https://ddmonitor.top/dl/<资产文件名>
```

上海实例只负责取临时地址和跳转，不读取文件正文，也不代理整包。城通公开服务条款限制第三方下载中转、转链和可执行文件直链；这是维护者明确要求的镜像通道，不是唯一下载来源。官网同时保留 GitHub 原始链接作为备用，上游取地址失败时服务也会优先回到该备用地址。不要删除备用链接或把 GitHub Release 资产移走。

## 组成

| 位置 | 作用 |
| --- | --- |
| `deployment/ctfile_dl.py` | 跳转服务：资产白名单、登录 Cookie、v4 接口取地址、307/回退、脱敏日志 |
| `deployment/ddmonitor-dl.service` | systemd 单元，独立用户 `ddmonitor-dl`，监听 `127.0.0.1:18080` |
| `deployment/ctfile-nginx.py` | 给现有 Nginx 站点补充 `/dl/` 反向代理的一次性脚本 |
| `deployment/ctfile-files.example.json` | 服务端映射文件示例 |
| `docs/data/ctfile-mirrors.json` | 官网允许展示城通镜像的资产名清单 |

服务端路径（上海实例）：

- `/usr/local/lib/ddmonitor-dl/ctfile_dl.py`
- `/etc/ddmonitor-dl/files.json`
- `/var/lib/ddmonitor-dl/ctfile-session.json`（`0600`，属主 `ddmonitor-dl`）
- `/etc/systemd/system/ddmonitor-dl.service`
- Nginx `/etc/nginx/sites-available/ddmonitor` 中的 `location ^~ /dl/`，反代到 `http://127.0.0.1:18080`

## 安装与更新

服务器操作只通过腾讯云轻量应用服务器控制台的「执行命令」或「文件管理」完成，不从本机 SSH。服务脚本和单元不会随静态站同步自动更新，修改后需要重新审核安装。

1. 创建系统用户和目录：

   ```sh
   useradd --system --no-create-home --shell /usr/sbin/nologin ddmonitor-dl
   install -d -o root -g root -m 0755 /usr/local/lib/ddmonitor-dl
   install -d -o root -g root -m 0755 /etc/ddmonitor-dl
   install -d -o ddmonitor-dl -g ddmonitor-dl -m 0700 /var/lib/ddmonitor-dl
   ```

2. 写入服务脚本、映射和 systemd 单元，确认 root 只写权限，脚本和映射为 `0644`。
3. 写入 `/var/lib/ddmonitor-dl/ctfile-session.json`，属主 `ddmonitor-dl`，模式 `0600`。这是登录态凭据，不是仓库文件；优先通过控制台文件管理或加密传输写入，不要把它留在命令历史或临时文件中。
4. 运行 `systemd-analyze verify`、`systemctl daemon-reload`、`systemctl enable --now ddmonitor-dl.service`。
5. 首次配置 Nginx 时运行 `python3 /root/ctfile-nginx.py`，在 `nginx -t` 成功后才 `systemctl reload nginx`。脚本会先备份原配置；`nginx -t` 失败时必须恢复备份。
6. 修改服务脚本、映射或 Cookie 后重启 `ddmonitor-dl.service`，再检查公网入口。

## 映射与登录态

- `/etc/ddmonitor-dl/files.json` 是白名单。键是官网使用的资产文件名，值是 `fid`、实际 `name`、`size` 和 `fallback`（GitHub 原始地址），顶层是 `workspace_id`。未知路径返回 404，不会把任意文件 id 当作跳转目标。
- 服务先请求 v4 `file/browse/stream`，核对返回文件名和大小与映射一致后再返回 307；不一致或上游失败时跳转 `fallback`，没有回退时返回 503。
- 登录 Cookie 在调用 v4 `refresh-token` 后按 `Set-Cookie` 滚动更新，原子写回状态文件；刷新失败会重读一次文件。登录态失效后需要从浏览器重新取得会话并替换文件（必要时重启服务）。
- 日志只记录时间、路径、状态、目标主机和来源（ctfile/fallback/error），不记录临时地址、Cookie 或地址参数。

## 官网接入

- `docs/data/ctfile-mirrors.json` 只列已经上传并回读核对过的资产名和基础地址。`tools/sync-software-release.mjs` 与 `tools/sync-plugin-releases.mjs` 读取清单，为匹配的软件或插件数据增加 `mirror` 字段；原来的 GitHub `download` 保持不变。
- 页面优先使用 `mirror`，并在按钮旁保留 GitHub 备用链接。`deployment/pull.py` 对首页和下载页的官方安装器链接检查因此仍然成立，不需要放宽校验。
- 未列入清单的新版本继续使用 GitHub。不要手工编辑同步生成的 `mirror` 字段；把资产名加入清单后由同步工具生成。
- 新资产流程：上传正式附件到城通 → 从平台临时地址完整回读并核对 SHA-256 → 更新服务端映射 → 把资产名加入 `docs/data/ctfile-mirrors.json` → 重启服务 → 运行同步、构建和测试 → 发布。

## 验证

- 服务端：`systemctl is-active ddmonitor-dl`、`journalctl -u ddmonitor-dl -n 20 --no-pager`、`ss -lntp | grep 18080`、`nginx -t`。
- 公网：对 `https://ddmonitor.top/dl/<资产名>` 检查 307 和 Location 主机；未登录下载并核对大小与完整 SHA-256；带 `Range` 的请求应返回 206。
- 回退：让上游取地址失败，确认页面/服务仍回到 GitHub 备用地址（没有回退时为 503），并检查日志不含地址和 Cookie。
- 网站：`npm run build`、`npm test`、`python3 -m unittest discover -s tests -p 'test_*.py'`、`git diff --check`。

## 回退

- 官网回退：从 `docs/data/ctfile-mirrors.json` 移除资产名或整份清单，重新同步构建后页面回到 GitHub 链接；紧急情况下可回退相关提交。GitHub Releases 仍保留。
- 服务回退：停止并禁用 `ddmonitor-dl.service`，在 Nginx 中移除 `/dl/` 反代并 reload。删除 `/etc/ddmonitor-dl`、`/var/lib/ddmonitor-dl` 前确认不再需要登录态。
- 不要删除 GitHub Release 资产，它们仍是回退来源。
