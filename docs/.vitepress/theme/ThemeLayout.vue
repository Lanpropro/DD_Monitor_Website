<script setup>
import DefaultTheme from 'vitepress/theme'
import { useData, withBase } from 'vitepress'
import { computed, nextTick, onBeforeUnmount, onMounted, provide, ref } from 'vue'
import DockNav from './DockNav.vue'
import SoftwareIntro from './SoftwareIntro.vue'
import { createAppearanceToggle } from './appearance.mjs'

const Layout = DefaultTheme.Layout
const { isDark, page, frontmatter } = useData()
const sidebarCollapsed = ref(false)
const sidebarAction = computed(() => sidebarCollapsed.value ? '展开左侧目录' : '收起左侧目录')
const printDocument = () => window.print()
provide('toggle-appearance', createAppearanceToggle(isDark, nextTick))

// 从手机抽屉切到桌面目录时，让 VitePress 同时解除页面滚动锁。
let desktop
function closeMobileSidebar(event) {
  if (event.matches) document.querySelector('.Layout > .VPBackdrop.backdrop')?.click()
}
onMounted(() => {
  desktop = window.matchMedia('(min-width: 960px)')
  desktop.addEventListener('change', closeMobileSidebar)
})
onBeforeUnmount(() => desktop.removeEventListener('change', closeMobileSidebar))
</script>

<template>
  <Layout :class="{ 'sidebar-collapsed': sidebarCollapsed }">
    <template #nav-bar-content-before><DockNav /></template>
    <template #doc-top>
      <div v-if="frontmatter.sidebar !== false" class="doc-sidebar-tools">
        <button type="button" class="doc-sidebar-toggle" aria-controls="VPSidebarNav"
          :aria-expanded="!sidebarCollapsed" :aria-label="sidebarAction" :title="sidebarAction"
          @click="sidebarCollapsed = !sidebarCollapsed">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="3" y="4" width="18" height="16" rx="2.5"/>
            <path d="M9 4v16"/>
            <path :d="sidebarCollapsed ? 'm14 9 3 3-3 3' : 'm16 9-3 3 3 3'"/>
          </svg>
        </button>
      </div>
      <SoftwareIntro v-if="page.relativePath === 'software.md'" />
    </template>
    <template #doc-before>
      <nav class="doc-trail" aria-label="文档路径">
        <a :href="withBase('/')">首页</a>
        <a v-if="page.relativePath.startsWith('plugins/')" :href="withBase('/plugins/')">插件目录</a>
        <a v-else :href="withBase('/guide')">使用文档</a>
        <span aria-current="page">{{ page.title }}</span>
      </nav>
      <DocMeta v-if="page.relativePath === 'software.md'" />
    </template>
    <template #aside-outline-before>
      <button class="doc-print" type="button" title="打印本页" aria-label="打印本页" @click="printDocument">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zM16 11h1"/></svg>
      </button>
    </template>
    <template #aside-outline-after>
      <nav class="doc-related" aria-label="相关链接">
        <a :href="withBase('/download')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>下载软件</a>
        <a :href="withBase('/guide/feedback')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h18v13H9l-5 4v-4H3zM8 9h8m-8 4h5"/></svg>反馈问题</a>
        <a :href="withBase('/plugins/#contributors')"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="7" r="4"/><path d="M2 21v-2a7 6 0 0 1 14 0v2M16 4a4 4 0 0 1 0 7m2 3q4 1 4 7"/></svg>插件贡献者</a>
        <a href="https://github.com/Lanpropro/DD_Monitor_CE" target="_blank" rel="noopener noreferrer"><span class="vpi-social-github" aria-hidden="true"></span>在 GitHub 上查看</a>
      </nav>
    </template>
  </Layout>
</template>

<style>
::view-transition-old(root), ::view-transition-new(root) { animation: none; mix-blend-mode: normal; }
::view-transition-old(root) { z-index: 1; }
::view-transition-new(root) { z-index: 2; }
</style>
