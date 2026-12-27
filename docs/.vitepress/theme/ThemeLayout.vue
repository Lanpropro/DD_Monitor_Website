<script setup>
import DefaultTheme from 'vitepress/theme'
import { useData } from 'vitepress'
import { nextTick, provide } from 'vue'
import DockNav from './DockNav.vue'
import SoftwareIntro from './SoftwareIntro.vue'
import { createAppearanceToggle } from './appearance.mjs'

const Layout = DefaultTheme.Layout
const { isDark, page } = useData()
provide('toggle-appearance', createAppearanceToggle(isDark, nextTick))
</script>

<template>
  <Layout>
    <template #nav-bar-content-before><DockNav /></template>
    <template #doc-top><SoftwareIntro v-if="page.relativePath === 'software.md'" /></template>
  </Layout>
</template>

<style>
::view-transition-old(root), ::view-transition-new(root) { animation: none; mix-blend-mode: normal; }
::view-transition-old(root) { z-index: 1; }
::view-transition-new(root) { z-index: 2; }
</style>
