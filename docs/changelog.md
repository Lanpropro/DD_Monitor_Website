---
layout: page
title: 更新日志
description: 按版本查看 DD 监控室 CE 的新增功能、使用变化和问题修复，下载当前正式版或查阅历史发布说明。
sidebar: false
aside: false
pageClass: changelog-page
---

<script setup>
import { withBase } from 'vitepress'
import ReleaseTimeline from './.vitepress/theme/ReleaseTimeline.vue'
</script>

<main class="changelog">
  <nav class="doc-trail" aria-label="文档路径">
    <a :href="withBase('/')">首页</a>
    <a :href="withBase('/software')">软件</a>
    <span aria-current="page">更新日志</span>
  </nav>

# DD 监控室 CE 更新日志

<ReleaseTimeline />

</main>
