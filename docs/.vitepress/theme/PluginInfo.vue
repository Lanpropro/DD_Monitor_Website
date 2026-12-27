<script setup>
import { computed } from 'vue'
import { withBase } from 'vitepress'
import plugins from '../../data/plugins.json'
import { pluginIcons } from './plugin-icons.mjs'
const props = defineProps({ id: { type: String, required: true } })
const plugin = computed(() => plugins.find(p => p.id === props.id))
</script>

<template>
  <div v-if="plugin" class="plugin-info">
    <div class="card-top">
      <div class="platform-icons">
        <img v-for="(icon, i) in plugin.icons" :key="icon" :src="withBase('/platforms/' + icon)" :alt="plugin.platforms[i]" width="28" height="28" />
        <svg v-if="!plugin.icons.length && pluginIcons[plugin.id]" viewBox="0 0 24 24" aria-hidden="true">
          <path :d="pluginIcons[plugin.id]" />
        </svg>
        <strong v-if="plugin.autoCatalog">{{ plugin.name }}</strong>
        <a v-if="plugin.communityAuthor" class="detail-link" :href="'https://github.com/' + plugin.communityAuthor"
          target="_blank" rel="noopener noreferrer">社区插件 · @{{ plugin.communityAuthor }} ↗</a>
      </div>
      <span class="version">v{{ plugin.version }}</span>
    </div>
    <p>{{ plugin.description }}</p>
    <p class="requirement">插件 ID <code>{{ plugin.id }}</code><span v-if="plugin.platforms.length"> · {{ plugin.platforms.join('、') }}</span></p>
    <div class="card-actions"><a class="action primary" :href="plugin.mirror || plugin.download">下载 v{{ plugin.version }} ZIP</a>
      <a v-if="plugin.mirror" class="action secondary" :href="plugin.download">GitHub 备用下载</a>
      <a class="detail-link" :href="plugin.release">发布说明 ↗</a>
      <a class="detail-link" :href="`https://github.com/Lanpropro/DD_Monitor_Plugins/tree/main/plugins/${plugin.id}`">插件源码 ↗</a></div>
    <p class="requirement">最低软件版本 v{{ plugin.minAppVersion }}{{ plugin.minAppVersion === '0.8' ? ' 热修复 1' : '' }} <span><a :href="withBase('/download#插件兼容性')">查看兼容要求</a> · <a :href="withBase('/guide/plugins')">安装步骤</a></span></p>
    <details><summary>安装包 SHA256</summary><code class="checksum">{{ plugin.sha256 }}</code></details>
  </div>
</template>
