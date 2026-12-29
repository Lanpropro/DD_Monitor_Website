# 内容与数据同步

> 类型：指南 ｜ 状态：维护中 ｜ 适用版本：全部版本 ｜ 更新：2026-12-29 ｜ 读者：网站维护者

网站的下载版本、插件目录和校验值来自软件与插件仓库的**正式 Release**。本页说明哪些内容自动同步、
哪些必须人工维护，以及失败时如何处理。

## 1. 数据来源

| 数据 | 来源 | 本地文件 | 同步工具 |
| --- | --- | --- | --- |
| 软件版本、安装器地址、SHA-256、发布日期 | DD_Monitor_CE 最新正式 Release | `docs/data/software-release.json` | `tools/sync-software-release.mjs` |
| 客户端更新清单 | 同一正式 Release 的 `app-update.json` 附件 | `docs/public/app-update.json`（构建时生成） | `tools/sync-software-release.mjs` |
| 更新日志、版本日期、发布说明链接 | 本体 [历史记录](https://github.com/Lanpropro/DD_Monitor_CE/blob/main/ddm/assets/release-history.json) 和正式 Release | `docs/data/software-history.json` | `tools/sync-software-release.mjs` |
| 插件版本、最低软件版本、下载地址、SHA-256、发布页 | DD_Monitor_Plugins 正式 Releases | `docs/data/plugins.json` | `tools/sync-plugin-releases.mjs` |

只接受官方仓库地址：

- 软件：`https://github.com/Lanpropro/DD_Monitor_CE/releases/...`
- 插件：`https://github.com/Lanpropro/DD_Monitor_Plugins/releases/...`

其他域名、手工拼接的地址或本机文件都不接受。

## 2. 软件同步

`tools/sync-software-release.mjs`：

- 读取 `releases/latest`，拒绝草稿、预发布和非稳定标签；
- 要求 `DDMonitorSetup.exe` 已上传，地址属于官方 Release，并提供 GitHub 计算的 `sha256`；
- 写入版本标签、发布日期、下载地址、安装包名、发布页与 SHA-256；
- 找不到资产或校验值时失败，保留现有数据。

```powershell
node tools/sync-software-release.mjs
```

本地运行会读取 GitHub API；频繁调用时设置只读的 `GITHUB_TOKEN`，不要使用带写权限的令牌。

### 本体更新清单备线

同步脚本单独下载正式 Release 公开附件 `app-update.json`，不随下载请求发送 GitHub 令牌。
清单上限为 1 MiB。脚本先按 GitHub 的大小和 SHA-256 核验原始字节，再核对版本、修订号及标签。
清单、完整包和可选增量包均须在同一正式 Release 中有唯一的同名已上传附件，地址、大小和摘要必须一致。
缺少附件或校验失败会停止本次构建，保留线上版本。请先检查本体正式发布的附件。

脚本原样保存清单，包括可能存在的 UTF-8 BOM。生成文件无需提交。VitePress 构建及腾讯云同步将其发布到
`https://ddmonitor.top/app-update.json`。上线时比对此地址与 Release 清单的字节和 SHA-256，
并按[城通镜像](#城通镜像)核对完整包及增量包的下载映射。客户端通过官网清单发现新版后优先走城通。

### 维护更新日志

每次同步都读取本体 `main` 的 `ddm/assets/release-history.json`，以正式 Release 标签核对公开范围。
时间线沿用软件的顺序、全部 `points` 和北京时间 `published_on`。每个版本链接到 GitHub 原文，当前版本另有安装器入口。
如果安装器先于历史要点发布，当前版本先显示发布日期和两个入口，待本体补齐要点后再同步。

请在本体历史记录中维护要点。相同标签下的热修复并入原记录，独立标签保留独立条目。
Pages 定时检查会比较历史文件的 SHA，单独修订要点也能触发构建。构建不会回写网站分支。
本地更新快照时，运行上方的同步命令，核对生成的 `docs/data/software-history.json` 后再提交。

## 3. 插件同步

`tools/sync-plugin-releases.mjs`：

- 分页读取插件仓库正式 Releases，按插件选择最高版本；
- 要求资产名为 `<插件ID>-<版本>.zip`，地址属于官方 Release，并提供 SHA-256；
- 下载后在内存中校验哈希并读取包内 `plugin.json` 的 ID、版本和最低软件版本，不执行、不解压到磁盘；
- 拒绝版本回退、清单不符、非官方地址；旧包缺少 `min_app_version` 时按新到旧检查正式 Release 的已校验目录，只复用 ID、版本、下载地址和 SHA-256 全部一致的条目；新目录指向另一份同版本包时，不会覆盖旧包的兼容要求；
- 新增插件通过校验后加入目录并生成基础详情页；已有页面的人工文案保留。

贡献者名单随插件目录一起更新。`tools/community-authors.mjs` 按插件 ID 关联官方插件仓库 `main` 分支的 `community/<id>.json`，核对登记作者和仓库所有者，复用或下载公开头像。只有已正式发布的插件才显示。定时检查包含登记文件的 SHA，仅更正署名也会触发同步。

`pluginContributors` 按 GitHub 账号合并作品，忽略大小写。维护、本体内置和早期直接投稿的署名单独保留。多款插件共用一个头像，悬停或聚焦可看完整名称。头像暂时不可用时显示账号首字母，下一次构建重新获取。

```powershell
node tools/sync-plugin-releases.mjs
```

同步更新 `docs/data/plugins.json`，新增插件时还会创建 `docs/plugins/<ID>.md` 的基础详情页；工作流不回写源码分支。本地运行后同时检查数据与新增页面的差异再提交。

首页、目录与侧栏通过 `docs/data/plugin-display.mjs` 将六个独立平台归入国内／海外两组；真实版本和包地址仍由 `plugins.json` 同步维护。汇总详情页的下载选择区直接读取独立包数据，不能用旧组合包版本代表整组平台。

### 城通镜像

`docs/data/ctfile-mirrors.json` 是人工维护的已验证镜像清单。同步工具读取它，为匹配的软件安装器和插件数据增加 `mirror`；原来的 GitHub `download` 地址不变，页面同时保留 GitHub 备用链接。首页和下载页仍保留 GitHub 安装器链接，`deployment/pull.py` 的校验因此不需要放宽。

清单中的资产必须已经在城通上传并通过完整 SHA-256 回读核对；未列入的新版本继续使用 GitHub。服务端跳转、登录态和服务器安装步骤见[城通网盘下载跳转](ctfile-download.md)。不要把城通登录 Cookie、文件 ID 或临时地址写进仓库。

### 商店签名目录镜像

官网每次执行 Pages 工作流时，在 VitePress 构建完成后运行 `node tools/mirror-store-catalog.mjs`。
脚本只读[官方插件仓库的目录分支](https://github.com/Lanpropro/DD_Monitor_Plugins/tree/store-catalog/catalog)，
在 `docs/.vitepress/dist/catalog/` 下按原始字节写入 `stable.json` 和 `preview.json`。这两个文件供客户端
回退使用，与网页展示用的 `docs/data/plugins.json` 分开。官网只持有 Ed25519 公钥，无需签名私钥或跨仓库写入权限。

- 两份文件各自不得超过 4 MiB。脚本对还原的载荷验签，检查格式版本、仓库、通道、非空发布列表和相同的生成时间。
  目录在生成后 14 天内有效，允许时钟最多提前 10 分钟。
- 同时读取官网现有的两份签名文件。主源不可用、批次不完整、时间倒退或同一时间内容冲突时，优先保留官网已验证的完整批次并发出警告。
- 首次启用前，主源和官网四个地址都明确返回 404 时，记录警告并继续正常部署网站。其余情况下若没有可验证的完整批次，
  停止部署以保留当前站点。先检查插件仓库目录生成任务，恢复后重新运行 Pages。
- 轮换公钥时与插件仓库和桌面客户端协调更新。网站只复制已签名的文件，不从展示数据推算安装信息。

## 4. 人工维护的内容

以下内容不会被同步覆盖：

- `docs/*.md`、`docs/plugins/*.md` 的页面正文和手写更新记录；
- `docs/.vitepress/theme/` 的首页、卡片、预览与交互；
- `docs/data/ctfile-mirrors.json` 的已验证镜像资产名清单；
- `docs/public/` 的截图、视频、平台图标与素材说明；
- 插件详情页的人工介绍、功能列表和更新记录。

页面介绍、功能描述和使用说明通过 PR 修改；自动同步只保证下载区和版本数据与已发布资产一致。

## 5. 验证

同步后至少执行：

```powershell
npm test
npm run build
git diff --check
```

检查点：

1. 核对正式版标签、北京时间和安装器 SHA-256，再逐版比对软件历史记录中的日期与更新要点。
2. `docs/data/plugins.json` 的每个下载地址属于官方 Release，版本没有回退；
3. 新增插件有详情页，最低软件版本展示正确；
4. 首页、下载页、插件目录和侧栏引用的版本一致；
5. 构建成功，`npm test` 通过；同步失败时没有发布半更新数据。

真实下载和安装仍由人工在浏览器中检查；测试通过不代表所有网络环境都能访问。

## 6. 顺序与失败处理

1. 软件仓库发布正式 Release，上传安装器、完整更新 ZIP、可选增量 ZIP 和 `app-update.json`，确认各附件已有 SHA-256；
2. 插件仓库按插件发布正式 Release，上传 ZIP 并提供 SHA-256；
3. 网站同步两个数据源，构建与测试；
4. 合并到 `main` 后部署，检查线上页面和下载链接。

同步或构建失败时工作流停止，`deploy` 作业不会执行，现有站点保持不变。先修复 Release 资产或元数据，
再重新运行；不要手改 JSON 绕过校验，也不要用本机重新打包的哈希替代公开附件。

## 相关文档

- [网站开发文档](README.md)
- [发布流程](release.md)
- [网站构建与发布](../WEBSITE.md)
- [文档规范](documentation.md)
