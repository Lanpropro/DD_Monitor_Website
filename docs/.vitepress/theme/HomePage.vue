<script setup>
import { withBase } from 'vitepress'
import { onMounted, onUnmounted, ref } from 'vue'
import { displayPlugins as plugins } from '../../data/plugin-display.mjs'
import platformPreviews from '../../data/platform-previews.json'
import PluginSubmission from './PluginSubmission.vue'
import release from '../../data/software-release.json'
import SplashWall from './SplashWall.vue'
import ScreenshotShowcase from './ScreenshotShowcase.vue'
import PluginCarousel from './PluginCarousel.vue'
import PlatformPreview from './PlatformPreview.vue'
import BackToIntro from './BackToIntro.vue'
import MatchSyncDemo from './MatchSyncDemo.vue'

const previewPlugin = ref(2)
const page = ref(null)
let observer
let motion
const pending = new Set()
const running = new Set()

function scrollToFeedback() {
  const feedback = document.getElementById('qq-feedback')
  if (!feedback) return
  feedback.focus({ preventScroll: true })
  feedback.scrollIntoView({ block: 'center' })
}

function showRemaining() {
  if (!motion.matches) return
  for (const target of pending) target.classList.remove('reveal-pending')
  pending.clear()
  for (const animation of running) animation.cancel()
  running.clear()
  observer?.disconnect()
}

onMounted(() => {
  motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  if (motion.matches || !('IntersectionObserver' in window)) return
  observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue
      target.classList.remove('reveal-pending')
      pending.delete(target)
      if (!motion.matches) {
        const animation = target.animate([
          { opacity: 0, transform: 'translateY(24px)' },
          { opacity: 1, transform: 'translateY(0)' }
        ], { duration: 650, delay: Number(target.dataset.revealDelay || 0), fill: 'backwards', easing: 'cubic-bezier(0.23, 1, 0.32, 1)' })
        running.add(animation)
        animation.onfinish = () => running.delete(animation)
      }
      observer.unobserve(target)
    }
  }, { threshold: 0, rootMargin: '0px 0px -80px 0px' })
  page.value.querySelectorAll('[data-reveal]').forEach(element => {
    element.classList.add('reveal-pending')
    pending.add(element)
    observer.observe(element)
  })
  motion.addEventListener('change', showRemaining)
})
onUnmounted(() => {
  observer?.disconnect()
  for (const animation of running) animation.cancel()
  running.clear()
  motion?.removeEventListener('change', showRemaining)
})
</script>

<template>
  <main ref="page" class="showcase">
    <section id="home-intro" class="hero" aria-labelledby="hero-title">
      <SplashWall />
      <div class="hero-body">
        <div class="hero-copy" data-reveal>
          <a class="release-badge" :href="release.release"><i></i>{{ release.tag }} 正式版 <span aria-hidden="true">↗</span></a>
          <h1 id="hero-title" tabindex="-1">DD 监控室 <span>CE</span></h1>
        </div>
        <div class="hero-intro" data-reveal data-reveal-delay="90">
          <p class="hero-description">喜欢的直播，在同一屏相遇。</p>
          <p class="hero-detail">最多 16 路直播同屏，声音和弹幕独立控制。<br>横屏、竖屏，按你的方式观看。</p>
          <div class="hero-actions">
            <a class="action primary" :href="release.mirror || release.download">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>立即下载
            </a>
            <a class="action secondary" href="#plugins"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/><path d="M17.5 3v7M14 6.5h7"/></svg>探索插件</a>
            <button class="action secondary" type="button" aria-controls="qq-feedback" @click="scrollToFeedback">QQ 群反馈 <span aria-hidden="true">↓</span></button>
          </div>
          <p class="hero-note">Windows 10 / 11　·　免费开源　·　B 站原生支持<span v-if="release.mirror"> · <a :href="release.download">GitHub 备用下载</a></span></p>
        </div>
      </div>
      <div class="hotspots" aria-label="功能介绍">
        <a href="#layouts"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="3"/><path d="M12 4v16M2 12h20"/></svg>多画面布局</a>
        <a href="#viewing"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4m4-8v12m4-15v18m4-14v10m4-7v4"/></svg>独立音量</a>
        <a href="#viewing"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14q2 0 2 2v10q0 2-2 2h-5l-4 3v-3H5q-2 0-2-2V6q0-2 2-2Zm3 5h8m-8 4h5"/></svg>实时弹幕</a>
      </div>
      <a class="explore-more" href="#layouts">查看软件界面<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 9 7 7 7-7"/></svg></a>
    </section>
    <div id="layouts" class="home-content">
      <ScreenshotShowcase>
        <div class="facts"><div><strong>16<span> 路</span></strong><span>最多同时管理直播</span></div><div><strong>横屏 / 竖屏</strong><span>一套适合你的布局</span></div><div><strong>独立控制</strong><span>音量、静音与画质</span></div><div><strong>{{ plugins.length }} 款插件</strong><span>扩展平台与观看方式</span></div></div>
      </ScreenshotShowcase>

      <section id="viewing" class="home-section viewing-section">
        <div class="section-heading"><div data-reveal><p class="eyebrow">01 / 观看体验</p><h2>把直播墙，<br />调成你的样子。</h2></div><div data-reveal data-reveal-delay="120"><p class="section-description">摆放直播 · 调整比例 · 控制声音</p><a :href="withBase('/software')">了解全部软件功能 ↗</a></div></div>
        <FeatureDemo />
      </section>

      <section id="plugins" class="home-section home-plugins" aria-labelledby="plugins-title">
        <div class="section-heading"><div data-reveal><p class="eyebrow">02 / 插件扩展</p><h2 id="plugins-title">让直播墙，多一点可能。</h2></div><a data-reveal data-reveal-delay="120" :href="withBase('/plugins/')">全部插件与安装说明 ↗</a></div>
        <PluginCarousel :initial-index="2" v-slot="{ duplicate }" data-reveal><article v-for="(plugin, i) in plugins" :key="plugin.id" class="home-plugin-card" :class="{ 'is-selected': previewPlugin === i }">
          <div class="card-top"><div class="platform-icons"><img v-for="(icon, j) in plugin.icons" :key="icon" :src="withBase('/platforms/' + icon)" :alt="plugin.platforms[j]" width="32" height="32" loading="lazy" /></div><span class="version">{{ plugin.platformPlugins ? '按平台选择' : 'v' + plugin.version }}</span></div>
          <span class="plugin-category">{{ String(i + 1).padStart(2, '0') }} / {{ plugin.category }}</span>
          <h3><a :tabindex="duplicate ? -1 : undefined" :href="withBase('/plugins/' + plugin.id + (plugin.platformPlugins ? '#下载选择' : ''))">{{ plugin.name }}</a></h3><p>{{ plugin.description }}</p>
          <div class="platform-tags"><span v-for="platform in plugin.platforms" :key="platform">{{ platform }}</span></div>
          <ul><li v-for="feature in plugin.features" :key="feature">{{ feature }}</li></ul>
          <a v-if="plugin.platformPlugins" :tabindex="duplicate ? -1 : undefined" class="plugin-demo-trigger" :href="withBase('/plugins/' + plugin.id + '#下载选择')" :aria-label="'选择' + plugin.name + '下载'"></a>
          <button v-else :tabindex="duplicate ? -1 : undefined" class="plugin-demo-trigger" :aria-pressed="previewPlugin === i" aria-controls="plugin-demo" :aria-label="'查看' + plugin.name + '的具体功能'" @click="previewPlugin = i"></button>
          <div class="card-actions"><a :tabindex="duplicate ? -1 : undefined" class="action primary" :href="plugin.platformPlugins ? withBase('/plugins/' + plugin.id + '#下载选择') : (plugin.mirror || plugin.download)">{{ plugin.platformPlugins ? '选择平台下载' : '下载 ZIP' }}</a><a v-if="!plugin.platformPlugins && plugin.mirror" :tabindex="duplicate ? -1 : undefined" class="detail-link" :href="plugin.download">GitHub 备用下载 ↗</a><a :tabindex="duplicate ? -1 : undefined" class="detail-link" :href="withBase('/plugins/' + plugin.id + (plugin.platformPlugins ? '#下载选择' : ''))">查看详情 ↗</a></div>
        </article></PluginCarousel>
        <div id="plugin-demo" class="plugin-demo-panel">
          <div class="plugin-demo-heading" data-reveal aria-live="polite"><p class="eyebrow">插件功能</p><h3>{{ plugins[previewPlugin].name }}</h3><p class="plugin-detail-description">{{ plugins[previewPlugin].description }}</p><a :href="withBase('/plugins/' + plugins[previewPlugin].id)">阅读完整说明 ↗</a></div>
          <div class="plugin-demo-content"><MatchSyncDemo v-if="plugins[previewPlugin].id === 'match_sync'" /><PlatformPreview v-else-if="platformPreviews[plugins[previewPlugin].id]" :key="plugins[previewPlugin].id" :plugin="plugins[previewPlugin]" /><div v-else class="plugin-card"><p>最低软件版本 v{{ plugins[previewPlugin].minAppVersion }}</p><ul><li v-for="detail in plugins[previewPlugin].featureDetails" :key="detail">{{ detail }}</li></ul><a :href="plugins[previewPlugin].release">查看发布说明与使用要求 ↗</a></div></div>
        </div>
        <p class="plugin-compatibility">插件独立下载、独立启用。安装前请查看<a :href="withBase('/download#插件兼容性')">软件版本与兼容要求</a>。</p>
        <PluginSubmission />
      </section>

      <section class="home-bottom"><div data-reveal><p class="eyebrow">准备好你的下一场观看</p><h2>打开软件，<br />把喜欢的直播拖进来。</h2></div><div class="bottom-actions" data-reveal data-reveal-delay="120"><a class="action primary" :href="withBase('/download')">获取软件 <span aria-hidden="true">↗</span></a><a :href="withBase('/guide')">第一次使用？阅读安装帮助</a></div></section>
    </div>
  </main>
  <BackToIntro />
</template>
