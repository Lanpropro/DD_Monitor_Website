# 城通网盘下载跳转

> 类型：指南 ｜ 状态：维护中 ｜ 适用版本：全部版本 ｜ 更新：2026-12-23 ｜ 读者：网站维护者

## 目的与边界

官网的下列载入口返回 `307` 跳转到城通网盘临时地址，文件实际由城通平台传输：

```text
https://ddmonitor.top/dl/<资产文件名>
```

上海实例只负责取临时地址和跳转，不读取文件正文，也不代理整包。城通公开服务条款限制第三方下载中转、转链和可执行文件直链；这是维护者明确要求的镜像通道，不是唯一下载来源。官网同时保留 GitHub 原始链接作为备用，上游取地址失败时服务也会优先回到该备用地址。不要删除备用链接或把 GitHub Release 资产移走。

## 组成

| 位置 | 作用 |
| --- | --- |
| `deployment/ctfile_dl.py` | 跳转服务：资产白名单、v4 取地址、altcha 自动重登、Cookie 滚动、307/回退、脱敏日志 |
| `deployment/ddmonitor-dl.service` | systemd 单元，独立用户 `ddmonitor-dl`，监听 `127.0.0.1:18080` |
| `deployment/ctfile-nginx.py` | 给现有 Nginx 站点补充 `/dl/` 反向代理的一次性脚本 |
| `deployment/ctfile-files.example.json` | 服务端映射文件示例 |
| `deployment/ctfile-login.example.json` | 服务端网站账号登录凭据示例 |
| `docs/data/ctfile-mirrors.json` | 官网允许展示城通镜像的资产名清单 |
| `docs/public/ctfile-manifest.json` | 由发布归档任务生成并发布的已验证文件映射；服务启动后覆盖种子映射 |
| 本机 `work/ctfile-release-archive/` | 下载/校验正式 Release 附件并发布上述清单的独立工具（勿当临时目录清理） |

服务端路径（上海实例）：

- `/usr/local/lib/ddmonitor-dl/ctfile_dl.py`
- `/etc/ddmonitor-dl/files.json`
- `/var/lib/ddmonitor-sync/live/ctfile-manifest.json`（由官网同步包发布的公开映射；服务只读并覆盖种子映射）
- `/var/lib/ddmonitor-dl/ctfile-session.json`（`0600`，属主 `ddmonitor-dl`；当前 v4 会话）
- `/var/lib/ddmonitor-dl/ctfile-login.json`（`0600`，属主 `ddmonitor-dl`；网站账号登录凭据，用于自动重登）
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
3. 写入 `/var/lib/ddmonitor-dl/ctfile-login.json`（网站账号邮箱和密码）与 `/var/lib/ddmonitor-dl/ctfile-session.json`（当前 v4 会话），属主 `ddmonitor-dl`，模式 `0600`。这两个都是凭据，不是仓库文件；优先通过控制台文件管理或临时 RSA 加密传输，传输后删除明文副本和临时密钥，不要留在命令历史或临时文件中。凭据文件必须使用拥有 `/dl/` 文件（workspace `3868646`）的网站账号；其他城通账号会得到 403，不能混用。会话文件可以为空或缺失，服务会从凭据文件自动登录并生成新会话；没有凭据文件时服务只依赖会话文件，仍需人工续期。
4. 运行 `systemd-analyze verify`、`systemctl daemon-reload`、`systemctl enable --now ddmonitor-dl.service`。
5. 首次配置 Nginx 时运行 `python3 /root/ctfile-nginx.py`，在 `nginx -t` 成功后才 `systemctl reload nginx`。脚本会先备份原配置；`nginx -t` 失败时必须恢复备份。
6. 修改服务脚本、映射、凭据或 Cookie 后重启 `ddmonitor-dl.service`，再检查公网入口和自动登录日志。

## 映射与登录态

- `/etc/ddmonitor-dl/files.json` 是白名单种子。键是官网使用的资产文件名，值是 `fid`、实际 `name`、`size` 和 `fallback`（GitHub 原始地址），顶层是 `workspace_id`。`/var/lib/ddmonitor-sync/live/ctfile-manifest.json` 存在时，服务把其中的已验证条目叠加到种子映射上；清单每分钟检查一次文件变化，更新后不需要重启。未知路径返回 404，不会把任意文件 id 当作跳转目标。
- 服务先请求 v4 `file/browse/stream`，核对返回文件名和大小与映射一致后再返回 307；不一致或上游失败时跳转 `fallback`，没有回退时返回 503。
- 登录 Cookie 在调用 v4 `refresh-token` 后按 `Set-Cookie` 滚动更新，原子写回状态文件；刷新失败会重读一次文件。会话无效或缺失时，服务使用 `/var/lib/ddmonitor-dl/ctfile-login.json` 中的网站账号执行 altcha 登录（当前接口 `https://api.ctfile.com/public/captcha/altcha?act=login` 和 `/public/login/login`），保存新 Cookie 后重试。登录逻辑与 Backend 的自动重登一致，入口使用当前前端所用的 `/public` 接口。登录失败后冷却 300 秒，期间请求回退 GitHub，避免反复撞登录接口。浏览器不需要保持城通登录。
- 凭据账号必须拥有映射文件所在的工作空间（当前 `3868646`）。服务用错误账号时会收到 `403 无权访问该工作空间`；不要复用 Backend 仓库 `.env` 的账号（其工作空间不同）。
- 日志只记录时间、路径、状态、目标主机和来源（ctfile/fallback/error），以及不带账号信息的 `ctfile-login` 成功/失败事件；不记录临时地址、Cookie、邮箱、密码、altcha 令牌或地址参数。

## 官网接入

- `docs/data/ctfile-mirrors.json` 只列已经上传并回读核对过的资产名和基础地址。`tools/sync-software-release.mjs` 与 `tools/sync-plugin-releases.mjs` 读取清单，为匹配的软件或插件数据增加 `mirror` 字段；原来的 GitHub `download` 保持不变。
- 页面优先使用 `mirror`，并在按钮旁保留 GitHub 备用链接。`deployment/pull.py` 对首页和下载页的官方安装器链接检查因此仍然成立，不需要放宽校验。
- 未列入清单的新版本继续使用 GitHub。不要手工编辑同步生成的 `mirror` 字段；由归档任务把已验证资产名写入清单后，网站同步工具生成。
- 新资产流程现由本机归档任务自动完成：GitHub Release 发布 → 上传并完整回读 SHA-256 → 发布 `docs/public/ctfile-manifest.json` 与更新 `docs/data/ctfile-mirrors.json` 到网站 `main` → Pages 构建 → 上海静态站同步 → 下载服务自动读取新清单。新增的版本化 CE 更新包、插件包和增量包也会进入映射，供客户端 GitHub 下载失败后回退。
- 手动兜底仍为：上传正式附件到城通 → 回读并核对 SHA-256 → 更新映射 → 更新镜像清单 → 重启服务/发布网站。上线前必须确认服务快照与清单中的 `fid`、`name`、`size` 一致。

## 验证

- 服务端：`systemctl is-active ddmonitor-dl`、`journalctl -u ddmonitor-dl -n 20 --no-pager`、`ss -lntp | grep 18080`、`nginx -t`。
- 自动登录：删除或置空 `/var/lib/ddmonitor-dl/ctfile-session.json`，或使用失效 Cookie 后请求 `/dl/chzzk_live-1.0.zip`，确认服务日志出现 `{"event":"ctfile-login","ok":true}`，随后 307 的 Location 主机为城通；不需要浏览器登录。
- 清单刷新：发布新版本后确认网站 `ctfile-manifest.json` 已更新、Tencent 同步已部署；服务日志应出现 `{"event":"mapping","files":...}`，随后 `/dl/<新资产名>` 可取 307。种子 `/etc/ddmonitor-dl/files.json` 仍保留 `proxy_control` 等旧条目，清单只覆盖清单内条目。
- 公网：对 `https://ddmonitor.top/dl/<资产名>` 检查 307 和 Location 主机；未登录下载并核对大小与完整 SHA-256；带 `Range` 的请求应返回 206。
- 回退：让上游取地址失败，确认页面/服务仍回到 GitHub 备用地址（没有回退时为 503），并检查日志不含地址和 Cookie。
- 网站：`npm run build`、`npm test`、`python3 -m unittest discover -s tests -p 'test_*.py'`、`git diff --check`。`test_ctfile_download` 覆盖 altcha 求解、自动登录触发、登录失败冷却和 Cookie 持久化。

## 回退

同名修订包的长度与 GitHub 正式附件不一致时，构建阶段对安装器和当前便携版写入官方预期长度与对应版本发布页。下载服务会拒绝旧文件的长度并回退，已有临时地址最多缓存 300 秒。首页、下载页和更新日志的安装器主按钮在此期间也指向发布页，GitHub 直达链接保留。插件映射不参与这项检查。

恢复前应在独立目录上传修订包，从城通完整回读并核对 GitHub SHA-256，再发布新文件 ID、长度、摘要和官方直达备用链接。上线后核对最终来源、Range 总长度及完整 SHA-256。仅检查 307 状态无法确认文件内容。

- 官网回退：从 `docs/data/ctfile-mirrors.json` 移除资产名或整份清单，重新同步构建后页面回到 GitHub 链接；紧急情况下可回退相关提交。GitHub Releases 仍保留。
- 服务回退：停止并禁用 `ddmonitor-dl.service`，在 Nginx 中移除 `/dl/` 反代并 reload。删除 `/etc/ddmonitor-dl`、`/var/lib/ddmonitor-dl` 前确认不再需要登录态。
- 凭据泄露或需要停用自动重登：删除 `/var/lib/ddmonitor-dl/ctfile-login.json` 并修改城通账号密码；服务将只依赖现有 Cookie，失效后回退 GitHub。
- 不要删除 GitHub Release 资产，它们仍是回退来源。
