<script setup>
import { computed } from 'vue'
import { useData } from 'vitepress'

const { page, frontmatter } = useData()
const updated = computed(() => page.value.lastUpdated
  ? new Date(page.value.lastUpdated).toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' })
  : '')
</script>

<template>
  <div class="doc-meta">
    <span v-if="frontmatter.readingWords">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6C8 3 4 4 2 5v14c3-1 6-2 10 1 4-3 7-2 10-1V5c-2-1-6-2-10 1v14"/></svg>
      约 {{ frontmatter.readingWords }} 字 · 阅读 {{ Math.ceil(frontmatter.readingWords / 350) }} 分钟
    </span>
    <time v-if="updated" :datetime="updated" title="文档更新日期">
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M7 3v4m10-4v4"/></svg>
      {{ updated }}
    </time>
  </div>
</template>
