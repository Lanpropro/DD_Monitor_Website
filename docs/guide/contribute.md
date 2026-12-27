---
title: 贡献插件
pageClass: guide-page
---

# 贡献插件

## 首次申请收录社区插件

1. **准备公开仓库。** 用个人 GitHub 账号[从插件模板创建仓库](https://github.com/Lanpropro/DD_Monitor_Plugin_Template/generate)，开启 Issues 和 Actions。已有仓库可以对照[模板说明](https://github.com/Lanpropro/DD_Monitor_Plugin_Template)整理。填写 `plugin.json`，将 `author` 设为仓库所有者的 GitHub 用户名，并在 README 中写明使用方法、验收步骤和反馈地址。
2. **发布带 ZIP 的稳定版。** 测试通过后，更新版本号和 `CHANGELOG.md`，提交代码并推送对应标签。例如，插件 `my_plugin` 的 `1.0` 版使用标签 `v1.0`。确认公开 Release 仅附一个插件包 `my_plugin-1.0.zip`，包内以 `my_plugin/` 为唯一根目录。草稿和预发布版不参与收录。
3. **由仓库所有者[申请收录](https://github.com/Lanpropro/DD_Monitor_Plugins/issues/new?template=4-community.yml)。** 保留标题前缀 `[社区插件]`，填写仓库地址、申请版本、测试环境、验收步骤、预期和实测结果、已知限制，并确认维护与分发许可。

地址或版本填错时，编辑原申请即可。自动检查通过后，在关联的草稿 PR 中跟进审核。官方验收通过后，插件才会通过插件商店分发。[查看完整收录要求](https://github.com/Lanpropro/DD_Monitor_Plugins/blob/main/CONTRIBUTING.md#独立仓库投稿)

## 收录后如何更新？

在自己的仓库处理 Issues。发布新版时，递增 `plugin.json` 中的版本号，更新 `CHANGELOG.md`，推送新标签并发布带 ZIP 的公开稳定版。请保留旧标签和附件，无需重复申请。

对于已启用更新检查的仓库，官方每天在北京时间 00:00 和 12:00 检查新版本，审核通过后发布。

## 如何直接贡献源码？

修改官方仓库中的插件或继续已有源码投稿时，请按[插件仓库的贡献指南](https://github.com/Lanpropro/DD_Monitor_Plugins/blob/main/CONTRIBUTING.md#日常开发与-pr)向 `develop` 分支提交 PR。
