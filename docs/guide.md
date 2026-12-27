---
title: 安装与使用帮助
pageClass: guide-page
---

<script setup>
import { watch } from 'vue'
import { useData, withBase } from 'vitepress'
import { movedGuideSection } from './.vitepress/theme/guide-redirect.mjs'

const { hash } = useData()
watch(hash, value => {
  const target = movedGuideSection(value)
  if (target) location.replace(withBase(target) + location.search + value)
}, { immediate: true })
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

## 接入更多直播平台

想在同一面画面墙观看其他平台的直播，先[安装对应插件](/guide/plugins)，再按平台[添加直播间链接或房间号](/guide/platforms)。
