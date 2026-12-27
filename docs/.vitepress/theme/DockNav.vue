<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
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

const nav = ref(null)
const marker = ref(null)

// 链接和标记共用定位容器。等路由写入 aria-current 后，再量新位置。
function alignMarker(slide) {
  const link = nav.value.querySelector('[aria-current="page"]:not([data-download])')
  marker.value = link && {
    '--link-left': link.offsetLeft + 'px',
    '--link-width': link.offsetWidth + 'px',
    transitionDuration: slide ? undefined : '0ms'
  }
}
// 文档与普通页面的搜索框位置不同，等侧栏布局就绪后再测量。
let frame
function scheduleMarker(slide) {
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(() => alignMarker(slide))
}
const resetMarker = () => scheduleMarker(false)
watch(() => page.value.relativePath, () => scheduleMarker(true), { flush: 'post' })
onMounted(() => {
  resetMarker()
  window.addEventListener('resize', resetMarker)
})
onUnmounted(() => {
  cancelAnimationFrame(frame)
  window.removeEventListener('resize', resetMarker)
})
</script>

<template>
  <nav ref="nav" class="dock-nav" aria-label="主要导航" :data-tracked="marker ? '' : undefined">
    <a v-for="item in items" :key="item.link" :href="withBase(item.link)" class="dock-item"
      :data-download="item.download" :aria-label="item.label" :aria-current="current === item.link ? 'page' : undefined">
      <svg v-if="item.download" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5" />
      </svg>
      <span class="dock-label">{{ item.label }}</span>
    </a>
    <span v-if="marker" class="dock-marker" :style="marker" aria-hidden="true"></span>
  </nav>
</template>
