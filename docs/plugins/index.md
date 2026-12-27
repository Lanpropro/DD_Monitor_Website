---
title: 插件列表
description: 按平台选择国内、海外直播插件，下载比赛二路、稍后再看、实时翻译和社区收录的 DD 轨迹等插件。
layout: page
sidebar: false
aside: false
---

<script setup>
import PluginContributors from '../.vitepress/theme/PluginContributors.vue'
</script>

<main class="catalog-page">
  <div class="catalog-page-head">
    <h1>探索<span>插件</span></h1>
    <p>软件已内置 B 站直播。选择更多直播平台，或给直播墙加上同步、翻译等功能。</p>
  </div>

<PluginCatalog />

<div class="catalog-install">

## 下载后怎么安装？

在「设置 → 插件」中导入单个插件的 ZIP，启用后点击「重启以应用」。旧版本按页面提示保存并重启。[查看安装与升级步骤](/guide/plugins)

请下载插件专用的 ZIP。GitHub 自动生成的 **Source code ZIP** 包含整个仓库的源码，无法作为单个插件导入。

<details>
<summary>旧版软件和比赛二路的兼容要求</summary>

插件需要 v0.3 或之后的配套软件，建议先升级到最新正式版。比赛二路还需要 PyAV、NumPy 和 FFmpeg。旧 v0.2 无法仅靠替换插件补齐这些依赖。[查看兼容说明与软件下载](/download#插件兼容性)

0.8 用户请先升级至热修复 1，再在国内或海外直播平台的下载选择区安装独立插件。新插件沿用原有关注并按声明接管对应平台。

</details>
</div>

<PluginContributors />

<PluginSubmission />
</main>
