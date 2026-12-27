# 网站开发文档

> 类型：索引 ｜ 状态：维护中 ｜ 适用版本：全部版本 ｜ 更新：2026-12-27 ｜ 读者：网站维护者、贡献者

本目录放网站仓库的开发文档。`docs/` 是 VitePress 的**公开站点内容**，会被构建和部署；
内部开发说明放在本目录，不进入站点构建。

## 快速入口

| 我想… | 先看 |
| --- | --- |
| 本地启动、修改页面 | [README](../README.md)、[网站构建与发布](../WEBSITE.md) |
| 提交改动 | [贡献指南](../CONTRIBUTING.md) |
| 更新软件/插件下载数据与商店签名目录镜像 | [内容与数据同步](content-sync.md) |
| 构建、测试、部署与回滚 | [发布流程](release.md) |
| 查找改版前的官网源码和静态包 | [第 236 版归档记录](archive/website-20261227-r236.md) |
| 检查腾讯云同步和恢复旧版本 | [腾讯云定时同步](tencent-sync.md) |
| 配置城通下载跳转与 GitHub 备用链接 | [城通网盘下载跳转](ctfile-download.md) |
| 新增或整理文档 | [文档规范](documentation.md) |

## 仓库边界

| 内容 | 位置 | 说明 |
| --- | --- | --- |
| 公开页面 | `docs/*.md`、`docs/plugins/*.md` | 会被 VitePress 构建；面向用户 |
| 更新日志 | `docs/changelog.md`、`docs/.vitepress/theme/ReleaseTimeline.vue` | `/changelog` 使用软件历史版本的要点和日期。[同步脚本](content-sync.md#维护更新日志)生成 `docs/data/software-history.json`，时间线和站内搜索共用这份数据，版本号用作直达锚点 |
| 软件与文档 | `docs/.vitepress/handbook.mjs`、`theme/ThemeLayout.vue`、`theme/documents.css` | 帮助、软件、下载、插件详情共用三栏。入门保留在 `docs/guide.md`，其余帮助主题在 `docs/guide/` 分页，旧书签由 `guide-redirect.mjs` 转到对应文章。左侧分组复用插件数据。桌面端由 `ThemeLayout.vue` 管理左栏收起状态，切换文章时保留，手机沿用 VitePress 抽屉。右侧目录取二、三级标题。软件页保留 `SoftwareIntro.vue`。修改文档标题时检查锚点与搜索 |
| 阅读信息 | `docs/.vitepress/theme/DocMeta.vue` | 统计 Markdown 正文中的汉字和外文单词，按每分钟 350 字估算。更新日期按源文件最近一次提交的北京时间显示，Pages 构建需保留 Git 历史 |
| 下载与插件目录 | `docs/download.md`、`docs/.vitepress/theme/PluginCatalog.vue` | 安装器和兼容表使用 `download.css`。`plugin-display.mjs` 管理平台分组、展开、搜索及独立插件计数。目录可就地展开平台，无脚本时链接至各组的下载选择区。`communityAuthor` 标注社区作者，`PluginContributors.vue` 展示贡献者主页和本地头像 |
| 主题与组件 | `docs/.vitepress/theme/` | 首页布局和渐隐遮罩在 `opening.css`，拖动与图片加载在 `SplashWall.vue`，主题变量在 `style.css`。顶栏当前页与选中标记由 `DockNav.vue` 管理，全站顶栏渐变、滚动磨砂和窄屏双行布局在 `dock.css` |
| 首页交互 | `docs/.vitepress/theme/HomePage.vue` | 首屏热点调用 `ScreenshotShowcase.vue` 与 `FeatureDemo.vue` 的切换方法。画廊的选项、说明、截图和放大预览共用选中项。观看演示按 `viewing-tour.mjs` 的时间轴同步步骤、光标和画面，手动操作时停止自动演示 |
| 插件展示 | `docs/.vitepress/theme/PluginShowcase.vue` | 选项、介绍、下载与演示共用选中项。`PluginRecording.vue` 只挂载当前选项的录屏，进入视口后静音播放，切换插件或离开视口时暂停。比赛标注跟随视频进度，国内外平台可在原位切到 `PlatformPreview.vue` 查看标注。首页与目录共用 `PluginSubmission.vue` 的[贡献指南](../docs/guide/contribute.md)、首次收录申请和仓库入口 |
| 构建数据 | `docs/data/software-release.json`、`docs/data/plugins.json` | 来自已发布 Release，由同步工具生成 |
| 镜像清单 | `docs/data/ctfile-mirrors.json` | 人工维护的已验证城通镜像资产名；修改后需同步、构建和测试 |
| 站点静态资源 | `docs/public/` | 截图、视频、平台图标与素材说明 |
| 开发文档 | `development/` | 不进入站点构建 |
| 构建输出 | `docs/.vitepress/dist/` | 构建产物；不手工编辑 |
| 本机资料 | `work/`、`node_modules/` | 不提交 |

## 全流程

| 阶段 | 做什么 | 产出 |
| --- | --- | --- |
| 需求 | 明确页面、文案或数据变化 | Issue/PR 描述与验收条件 |
| 设计 | 确认页面结构、数据来源和回退 | 本目录或 PR 说明 |
| 实现 | 页面、组件、样式或数据同步脚本 | 代码与测试 |
| 验证 | 构建、`npm test`、检查同步后的数据 | 命令与结果 |
| 发布 | 合并到 `main`，手动或定时部署 | 部署记录与线上检查 |
| 同步 | 读取软件/插件正式 Release | `docs/data/*.json`；新增插件还会生成基础详情页，构建时更新并审阅差异 |

网站只展示已发布资产；软件与插件先发布，网站最后同步。详细介绍仍通过 PR 修改，自动同步不改写人工文案。

## 文档维护

- 开发文档写元信息：类型、状态、适用版本、更新日期、读者；格式见[文档规范](documentation.md)。
- 新增开发文档放本目录并在本页登记；不要放进 `docs/`，避免被当作公开页面构建。
- 跨仓库引用使用完整 GitHub URL；不写本机绝对路径、账号、Cookie 或令牌。
- 提交前运行：

```powershell
npm test
npm run build
git diff --check
```

完整规则见[文档规范](documentation.md)；共享写作原则见本体仓库的
[开发文档规范](https://github.com/Lanpropro/DD_Monitor_CE/blob/develop/docs/standards/documentation.md)。
