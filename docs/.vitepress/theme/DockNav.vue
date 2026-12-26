<script setup>
import { computed } from 'vue'
import { useData, withBase } from 'vitepress'

const { page } = useData()
const items = [
  { label: '首页', link: '/', file: 'index.md' },
  { label: '软件', link: '/software', file: 'software.md' },
  { label: '插件', link: '/plugins/', file: 'plugins/' },
  { label: '下载', link: '/download', file: 'download.md', download: true },
  { label: '帮助', link: '/guide', file: 'guide.md' }
]
const current = computed(() => items.find(item => item.file.endsWith('/')
  ? page.value.relativePath.startsWith(item.file)
  : page.value.relativePath === item.file)?.link)
</script>

<template>
  <nav class="dock-nav" aria-label="主要导航">
    <a v-for="item in items" :key="item.link" :href="withBase(item.link)" class="dock-item"
      :data-download="item.download" :aria-label="item.label" :aria-current="current === item.link ? 'page' : undefined">
      <svg v-if="item.download" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5" />
      </svg>
      <span class="dock-label">{{ item.label }}</span>
    </a>
  </nav>
</template>
