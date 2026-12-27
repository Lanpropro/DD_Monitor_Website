<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useData, withBase } from 'vitepress'

const { page } = useData()
const items = [
  { label: '首页', link: '/', file: 'index.md' },
  { label: '软件', link: '/software', file: 'software.md' },
  { label: '插件', link: '/plugins/', file: 'plugins/' },
  { label: '下载', link: '/download', file: 'download.md', download: true },
  { label: '帮助', link: '/guide', file: 'guide.md' },
  { label: '更新日志', link: '/changelog', file: 'changelog.md' }
]
const current = computed(() => {
  const path = page.value.relativePath
  if (path.startsWith('guide/')) return '/guide'
  return items.find(item => item.file.endsWith('/') ? path.startsWith(item.file) : path === item.file)?.link
})

const nav = ref(null)
const marker = ref(null)
const ready = ref(false)

// 链接和标记共用定位容器。等路由写入 aria-current 后，再量新位置。
function alignMarker(slide) {
  const link = nav.value.querySelector('[aria-current="page"]:not([data-download])')
  marker.value = link && {
    '--link-left': link.offsetLeft + 'px',
    '--link-width': link.offsetWidth + 'px',
    transitionDuration: slide ? undefined : '0ms'
  }
}
// 等页面完成布局后再测量，避免连续切页时选中标记错位。
let frame
function scheduleMarker(slide) {
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(() => alignMarker(slide))
}
const resetMarker = () => scheduleMarker(false)
watch(() => page.value.relativePath, () => scheduleMarker(true), { flush: 'post' })
onMounted(() => {
  ready.value = true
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
    <!-- 首次挂载前由浏览器直接打开链接，挂载后恢复站内切换和标记动效。 -->
    <a v-for="item in items" :key="item.link" :href="withBase(item.link)" class="dock-item"
      :target="ready ? undefined : '_self'"
      :data-download="item.download" :aria-label="item.label" :aria-current="current === item.link ? 'page' : undefined">
      <svg v-if="item.download" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5" />
      </svg>
      <span class="dock-label">{{ item.label }}</span>
    </a>
    <span v-if="marker" class="dock-marker" :style="marker" aria-hidden="true"></span>
  </nav>
</template>
