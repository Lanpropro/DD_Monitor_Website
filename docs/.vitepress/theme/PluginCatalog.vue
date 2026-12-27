<script setup>
import { computed, ref } from 'vue'
import { withBase } from 'vitepress'
import { displayPlugins as plugins } from '../../data/plugin-display.mjs'
import { pluginIcons } from './plugin-icons.mjs'

const categories = ['全部', ...new Set(plugins.map(p => p.category))]
const query = ref('')
const category = ref('全部')
const filtered = computed(() => plugins.filter(p =>
  (category.value === '全部' || p.category === category.value) &&
  [p.name, p.id, ...p.platforms].join(' ').toLowerCase().includes(query.value.trim().toLowerCase())
))
</script>

<template>
  <div class="catalog-controls">
    <label class="catalog-search">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/></svg>
      <input v-model="query" type="search" aria-label="搜索插件或平台" placeholder="搜索插件或平台，如抖音" />
    </label>
    <div class="filters" role="group" aria-label="插件分类"
      :style="{ '--count': categories.length, '--index': categories.indexOf(category) }">
      <button v-for="item in categories" :key="item"
        :aria-pressed="category === item" @click="category = item">{{ item }}</button>
    </div>
  </div>
  <div class="catalog-summary">
    <span class="result-count" aria-live="polite">{{ filtered.length }} 个插件</span>
    <a class="detail-link" :href="withBase('/download#插件兼容性')">查看兼容要求 ↗</a>
  </div>
  <div class="plugin-grid">
    <article v-for="p in filtered" :key="p.id" class="plugin-card">
      <div class="card-top">
        <div v-if="p.icons.length" class="platform-icons">
          <img v-for="(icon, i) in p.icons" :key="icon" :src="withBase('/platforms/' + icon)"
            :alt="p.platforms[i]" :title="p.platforms[i]" width="28" height="28" />
        </div>
        <svg v-else class="catalog-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path :d="pluginIcons[p.id] || 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 17.5h7M17.5 14v7'" />
        </svg>
        <span class="version">{{ p.platformPlugins ? p.platformPlugins.length + ' 个平台' : 'v' + p.version }}</span>
      </div>
      <h2><a :href="withBase('/plugins/' + p.id + (p.platformPlugins ? '#下载选择' : ''))">{{ p.name }}</a></h2>
      <p>{{ p.description }}</p>
      <div class="card-actions">
        <a class="action primary" :href="p.platformPlugins ? withBase('/plugins/' + p.id + '#下载选择') : (p.mirror || p.download)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>
          {{ p.platformPlugins ? '选择平台下载' : '下载 ZIP' }}
        </a>
        <a v-if="!p.platformPlugins && p.mirror" class="detail-link" :href="p.download">GitHub 备用下载 ↗</a>
        <a class="detail-link" :href="withBase('/plugins/' + p.id)">查看详情 ↗</a>
      </div>
    </article>
  </div>
  <div v-if="!filtered.length" class="empty-result"><p>没有匹配的插件。试试平台名称，或清空筛选。</p>
    <button class="action secondary" @click="query = ''; category = '全部'">显示全部插件</button></div>
</template>
