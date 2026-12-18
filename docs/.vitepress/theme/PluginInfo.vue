<script setup>
import { computed } from 'vue'
import { withBase } from 'vitepress'
import plugins from '../../data/plugins.json'
const props = defineProps({ id: { type: String, required: true } })
const plugin = computed(() => plugins.find(p => p.id === props.id))
</script>

<template>
  <div v-if="plugin" class="plugin-info">
    <div class="card-top"><div class="platform-icons"><img v-for="(icon, i) in plugin.icons" :key="icon"
      :src="withBase('/platforms/' + icon)" :alt="plugin.platforms[i]" width="32" height="32" /></div>
      <span class="version">v{{ plugin.version }}</span></div>
    <h2 v-if="plugin.autoCatalog">{{ plugin.name }}</h2>
    <p>{{ plugin.description }}</p>
    <p>插件 ID：<code>{{ plugin.id }}</code><span v-if="plugin.platforms.length"> · 支持 {{ plugin.platforms.join('、') }}</span></p>
    <div class="card-actions"><a class="action primary" :href="plugin.mirror || plugin.download">下载 v{{ plugin.version }} ZIP</a>
      <a v-if="plugin.mirror" class="action secondary" :href="plugin.download">GitHub 备用下载</a>
      <a class="action secondary" :href="plugin.release">发布说明</a>
      <a class="action secondary" :href="`https://github.com/Lanpropro/DD_Monitor_Plugins/tree/main/plugins/${plugin.id}`">插件源码</a></div>
    <p class="requirement">最低软件版本 v{{ plugin.minAppVersion }}。安装前请先阅读<a :href="withBase('/download#插件兼容性')">软件兼容要求</a>，推荐使用最新公开版软件，旧 v0.2 不能补齐这些依赖。</p>
    <details><summary>安装包 SHA256</summary><code class="checksum">{{ plugin.sha256 }}</code></details>
  </div>
</template>
