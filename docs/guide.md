---
title: 安装与使用帮助
pageClass: guide-page
---

<script setup>
import { withBase } from 'vitepress'
</script>

# 从下载到第一面直播墙

::: info 运行环境

DD 监控室 CE 支持 **Windows 10 和 Windows 11**。观看 B 站直播无需安装插件，其他平台可在插件商店单独安装。

<a class="guide-download" :href="withBase('/download#windows-安装器')">
  <strong><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>下载 DD 监控室 CE</strong>
  <span>获取 Windows 安装器，查看兼容要求。</span>
</a>

**第一次使用？** 准备好 B 站直播间号或直播链接，然后[启动软件并添加直播间](#启动软件)。
:::

<a class="guide-shot" :href="withBase('/screenshots/landscape.webp')" target="_blank" rel="noopener noreferrer" aria-label="在新标签页查看直播墙原图">
  <img :src="withBase('/screenshots/landscape.webp')" width="1920" height="1064" alt="DD 监控室 CE 的关注列表和多画面直播墙" />
</a>

## 启动软件

1. 从[下载页](/download)获取 Windows 安装器 `DDMonitorSetup.exe`。
2. 运行安装器，按提示选择安装位置并完成安装。
3. 使用安装器创建的快捷方式启动 `DD监控室CE.exe`。
4. 首次启动时添加 B 站直播间号或官方链接。需要导入 B 站关注时再扫码登录。
5. 从关注列表拖入画面格子，选择布局，调整各路音量。

源码启动方式、libmpv 运行库准备与完整依赖见[软件 README](https://github.com/Lanpropro/DD_Monitor_CE)。

## 安装插件

::: warning 先确认配套软件
建议先升级到最新正式版，再按[插件兼容性说明](/download#插件兼容性)确认所需的最低软件版本与使用要求。
:::

优先在软件内打开插件商店，按需安装、启用并按提示重启。也可手动下载：

1. 到[插件列表](/plugins/)下载需要的插件 ZIP，下载按钮会提供各插件对应版本的独立 ZIP。
2. 打开软件「设置 → 插件」，点击「装载插件…」选择 ZIP，也可将 ZIP 拖入插件页面。
3. 确认插件出现在列表中，勾选启用。
4. 点击「重启以应用」；旧版本按页面提示保存并重启。重启后再添加该平台直播间。

每个 ZIP 顶层只有与插件 ID 相同的文件夹。**不要导入 GitHub 的 Source code ZIP**，也不要将两个插件包合并。

手动安装时，将插件文件夹放入当前数据目录的 `plugins_user/<ID>`。安装版默认在当前用户 AppData，便携版和源码版默认在程序旁；迁移后以「数据与存储」显示的目录为准。

## 添加其他平台直播间

- 虎牙、斗鱼、抖音可使用官方直播间链接，或输入 `huya:房间号`、`douyu:房间号`、`douyin:房间号`。
- [企鹅体育](/plugins/qie_live)使用官方直播间链接。[腾讯视频直播](/plugins/tencent_video_live)使用单场直播间链接，赛前就能添加。
- Twitch：使用 `https://www.twitch.tv/频道名` 或 `twitch:频道名`。
- YouTube：使用直播视频链接，或频道的 `/live` 链接。关注频道可跟随其下一场直播；视频链接固定到单场直播。
- [CHZZK](/plugins/chzzk_live) 使用 `https://chzzk.naver.com/live/频道ID`，可在公开直播间以访客身份阅读实时弹幕。
- 纯数字房间号仍按 B 站处理。具体平台能力见[插件目录](/plugins/)。

添加后将关注卡片拖入格子。聊天弹幕需要选择包含弹幕格的布局；弹幕会跟随主画面。

## 升级或禁用插件

优先使用软件内插件更新入口，更新后按提示重启。手动导入与替换请遵循该插件发布说明；不要将同 ID 的两个版本作为独立插件重复安装。

如果只是暂时不用，取消勾选并保存重启即可。平台插件禁用后，对应关注与格子转为暂存；重新启用后恢复，已被其他内容占用的格子会保留新内容。

使用 0.8 的用户请先升级至 0.8 热修复 1 或更高版本。国内和海外旧组合包已停止维护，可逐个平台迁移到独立插件。原有关注、账号、房间 ID 和分组会保留，尚未迁移的平台可继续使用旧组合包。

国内旧组合包曾从 `huya_watch` 更名为 `domestic_live`。软件会迁移旧设置，请勿同时安装这两个版本。

## 常见问题

### 插件导入成功，却不能播放？

先确认软件构建是否包含插件所需接口，再检查网络能否访问平台、直播是否正在进行，以及 FFmpeg 是否可用。便携版随包提供 FFmpeg；源码环境需按软件说明安装依赖，具体版本以对应软件与插件的依赖说明为准。

### 有画面，没有聊天？

选择弹幕布局，确认主画面是对应平台直播间。部分 YouTube 直播关闭聊天。各插件支持的聊天读取、发送与互动能力以对应说明为准；平台协议变更也可能影响连接。

### 画质名称为什么不是统一的 1080P？

插件显示直播间实际提供的档位。虎牙的蓝光码率名称不等于像素分辨率；其他平台也以返回的尺寸、帧率或档位名称为准。海外插件额外提供自动画质。

### 海外直播加载失败？

确认当前网络可访问相应平台。登录限制、年龄验证、会员内容或地区权限不在插件匿名公开直播的支持范围内。

## 贡献插件

### 首次申请收录社区插件

1. **准备公开仓库。** 用个人 GitHub 账号[从插件模板创建仓库](https://github.com/Lanpropro/DD_Monitor_Plugin_Template/generate)，开启 Issues 和 Actions。已有仓库可以对照[模板说明](https://github.com/Lanpropro/DD_Monitor_Plugin_Template)整理。填写 `plugin.json`，将 `author` 设为仓库所有者的 GitHub 用户名，并在 README 中写明使用方法、验收步骤和反馈地址。
2. **发布带 ZIP 的稳定版。** 测试通过后，更新版本号和 `CHANGELOG.md`，提交代码并推送对应标签。例如，插件 `my_plugin` 的 `1.0` 版使用标签 `v1.0`。确认公开 Release 仅附一个插件包 `my_plugin-1.0.zip`，包内以 `my_plugin/` 为唯一根目录。草稿和预发布版不参与收录。
3. **由仓库所有者[申请收录](https://github.com/Lanpropro/DD_Monitor_Plugins/issues/new?template=4-community.yml)。** 保留标题前缀 `[社区插件]`，填写仓库地址、申请版本、测试环境、验收步骤、预期和实测结果、已知限制，并确认维护与分发许可。

地址或版本填错时，编辑原申请即可。自动检查通过后，在关联的草稿 PR 中跟进审核。官方验收通过后，插件才会通过插件商店分发。[查看完整收录要求](https://github.com/Lanpropro/DD_Monitor_Plugins/blob/main/CONTRIBUTING.md#独立仓库投稿)

### 收录后如何更新？

在自己的仓库处理 Issues。发布新版时，递增 `plugin.json` 中的版本号，更新 `CHANGELOG.md`，推送新标签并发布带 ZIP 的公开稳定版。请保留旧标签和附件，无需重复申请。

对于已启用更新检查的仓库，官方每天在北京时间 00:00 和 12:00 检查新版本，审核通过后发布。

### 如何直接贡献源码？

修改官方仓库中的插件或继续已有源码投稿时，请按[插件仓库的贡献指南](https://github.com/Lanpropro/DD_Monitor_Plugins/blob/main/CONTRIBUTING.md#日常开发与-pr)向 `develop` 分支提交 PR。

## 反馈问题

- **软件本体问题**请到[软件仓库](https://github.com/Lanpropro/DD_Monitor_CE/issues)反馈。
- **社区插件的功能问题或建议**请在[社区插件目录](https://github.com/Lanpropro/DD_Monitor_Plugins/blob/main/community/README.md)找到对应作者的 Issues。
- **插件下载、安装、更新或商店问题**请使用[官方插件反馈表单](https://github.com/Lanpropro/DD_Monitor_Plugins/issues/new/choose)。目录中找不到插件或无法访问作者仓库时，也可以在这里反馈。

反馈时写明软件来源、插件名称与版本、操作步骤及错误提示。不要上传登录凭据、个人配置或带签名的媒体地址。
