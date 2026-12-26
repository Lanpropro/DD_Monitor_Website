<script setup>
import { computed, ref } from 'vue'
import { withBase } from 'vitepress'
import { displayPlugins } from '../../data/plugin-display.mjs'
import previews from '../../data/platform-previews.json'
import MatchSyncDemo from './MatchSyncDemo.vue'
import PlatformPreview from './PlatformPreview.vue'

const labels = { domestic_live: '国内直播', global_live: '海外直播', bili_watchlater: '稍后再看' }
const icons = {
  match_sync: 'M3 6h18v13H3zM12 6v13M6 10v5m3-3.5v2M15 10v5m3-3.5v2M9 3h6',
  proxy_control: 'M5 10a2 2 0 1 0 0 4 2 2 0 1 0 0-4m14-7a2 2 0 1 0 0 4 2 2 0 1 0 0-4m0 14a2 2 0 1 0 0 4 2 2 0 1 0 0-4M7 11l10-5M7 13l10 5',
  qie_live: 'M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0ZM12 7l5 3-2 6H9l-2-6Zm0 0V2m5 8 4-1m-6 7 3 4m-9-4-3 4m1-10L3 9',
  m3u_live: 'M4 3h16q2 0 2 2v11q0 2-2 2H4q-2 0-2-2V5q0-2 2-2Zm6 4 5 3.5-5 3.5ZM8 21h8',
  live_translate: 'M2 5h12M8 2v3M5 8q1.5 4 6 7M12 5q-1 8-9 12m9 4 5-13 5 13m-8-4h6'
}
const highlights = {
  qie_live: ['公开体育直播间', '720p 原生播放', '只读弹幕'],
  m3u_live: ['电视预设', 'M3U 频道', 'HLS 直播'],
  live_translate: ['选择直播间音轨', '本地语音识别', '双语字幕显示']
}
// 首页先展示带录屏的插件，目录和下载页继续使用原顺序。
const order = ['match_sync', 'domestic_live', 'global_live', 'bili_watchlater', 'live_translate', 'qie_live', 'm3u_live', 'proxy_control']
const rank = plugin => order.includes(plugin.id) ? order.indexOf(plugin.id) : order.length
const plugins = [...displayPlugins].sort((a, b) => rank(a) - rank(b))
const active = ref(0)
const selected = computed(() => plugins[active.value])
const dialog = ref(null)
const showMap = ref(false)

function move(event, index) {
  const keys = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: plugins.length - 1 }
  if (!Object.hasOwn(keys, event.key) || event.ctrlKey || event.altKey || event.metaKey) return
  event.preventDefault()
  active.value = (keys[event.key] + plugins.length) % plugins.length
  event.currentTarget.parentElement.querySelectorAll('[role=tab]')[active.value].focus()
}

function openPreview() {
  dialog.value.showModal()
  const player = dialog.value.querySelector('video[controls]')
  player?.play().catch(() => {})
}
function closePreview() {
  dialog.value.querySelector('video')?.pause()
  showMap.value = false
}
</script>

<template>
  <header class="plugin-heading" data-reveal>
    <h2 class="showcase-title" id="plugins-title">让直播墙，<span>多一点可能。</span></h2>
    <a class="detail-link" :href="withBase('/plugins/')">全部插件与安装说明 ↗</a>
  </header>
  <div class="plugin-tabs" role="tablist" aria-label="插件扩展" data-reveal data-reveal-delay="60"
    :style="{ '--count': plugins.length, '--index': active, '--column': active % 4, '--row': Math.floor(active / 4) }">
    <button v-for="(plugin, i) in plugins" :key="plugin.id" role="tab" :id="'tab-' + plugin.id" :aria-label="plugin.name"
      :aria-controls="'panel-' + plugin.id" :aria-selected="active === i" :tabindex="active === i ? 0 : -1"
      @click="active = i" @keydown="move($event, i)">
      <span class="plugin-mark" :class="{ stack: plugin.platformPlugins }" aria-hidden="true">
        <svg v-if="icons[plugin.id]" viewBox="0 0 24 24"><path :d="icons[plugin.id]" /></svg>
        <i v-else v-for="image in plugin.icons" :key="image"><img :src="withBase('/platforms/' + image)" alt="" /></i>
      </span>
      {{ labels[plugin.id] || plugin.name }}
    </button>
  </div>
  <div id="plugin-demo" class="plugin-deck" data-reveal data-reveal-delay="120">
    <article v-for="(plugin, i) in plugins" :key="plugin.id" class="plugin-panel" role="tabpanel"
      :id="'panel-' + plugin.id" :aria-labelledby="'tab-' + plugin.id" :aria-hidden="i !== active" :inert="i !== active"
      :style="{ '--shift': i < active ? '-1' : '1' }">
      <div class="plugin-copy">
        <p class="version-note" v-if="plugin.platformPlugins">按平台独立安装</p>
        <p class="version-note" v-else>v{{ plugin.version }}　/　{{ plugin.id === 'bili_watchlater' ? '需 v0.8 热修复 1 或更高版本' : '适用于 v' + plugin.minAppVersion + ' 及以上' }}</p>
        <h3>{{ plugin.name }}</h3>
        <p>{{ plugin.description }}</p>
        <div class="card-actions">
          <a class="action primary" :href="plugin.platformPlugins ? withBase('/plugins/' + plugin.id + '#下载选择') : (plugin.mirror || plugin.download)">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>
            {{ plugin.platformPlugins ? '选择平台下载' : '下载 ZIP' }}
          </a>
          <a class="detail-link" :href="withBase('/plugins/' + plugin.id)">查看详情 ↗</a>
          <a v-if="!plugin.platformPlugins && plugin.mirror" class="detail-link" :href="plugin.download">GitHub 备用下载 ↗</a>
        </div>
      </div>
      <button v-if="previews[plugin.id] || plugin.id === 'match_sync'" class="plugin-art preview-image"
        aria-haspopup="dialog" :aria-label="'查看' + plugin.name + '演示'" @click="openPreview">
        <img :src="withBase('/previews/' + (previews[plugin.id]?.image || 'match-sync.webp'))" alt="" width="1920" height="1080" loading="lazy" />
        <span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v16l13-8Z"/></svg>查看演示</span>
      </button>
      <div v-else class="plugin-art preview-points">
        <span class="plugin-mark" aria-hidden="true">
          <svg v-if="icons[plugin.id]" viewBox="0 0 24 24"><path :d="icons[plugin.id]"/></svg>
          <img v-else-if="plugin.icons[0]" :src="withBase('/platforms/' + plugin.icons[0])" alt="" />
        </span>
        <ul><li v-for="point in highlights[plugin.id] || plugin.features" :key="point">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 12 5 5L20 6"/></svg>{{ point }}
        </li></ul>
      </div>
    </article>
  </div>
  <dialog ref="dialog" class="plugin-viewer" :aria-label="selected.name + '演示'" @click.self="dialog.close()" @close="closePreview">
    <div class="viewer-contents">
      <div class="viewer-toolbar">
        <strong>{{ selected.name }}</strong>
        <button v-if="selected.platformPlugins" @click="showMap = !showMap">{{ showMap ? '查看录屏' : '查看画面标注' }}</button>
        <button aria-label="关闭演示" class="viewer-close" @click="dialog.close()">×</button>
      </div>
      <MatchSyncDemo v-if="selected.id === 'match_sync'" />
      <PlatformPreview v-else-if="showMap && previews[selected.id]" :plugin="selected" />
      <video v-else-if="previews[selected.id]" :src="withBase('/videos/' + previews[selected.id].image.replace('.webp', '-recording.mp4'))"
        :poster="withBase('/previews/' + previews[selected.id].image)" preload="none" controls muted playsinline />
    </div>
  </dialog>
  <p class="plugin-compatibility">插件可独立安装和启用　<a :href="withBase('/download#插件兼容性')">查看兼容要求 ↗</a></p>
</template>

<style scoped>
.plugin-heading { text-align: center; margin-bottom: 30px; }
.plugin-heading a { display: inline-block; margin-top: 14px; }
.plugin-tabs {
  --gap: 8px;
  display: grid;
  grid-template-columns: repeat(var(--count), minmax(0, 1fr));
  grid-auto-rows: 1fr;
  position: relative;
  isolation: isolate;
  max-width: 1170px;
  gap: var(--gap);
  margin: 0 auto 24px;
}
.plugin-tabs::before {
  content: "";
  position: absolute;
  grid-area: 1 / 1 / 2 / 2;
  inset: 0;
  z-index: -1;
  background: var(--vp-c-brand-soft);
  border-radius: 16px;
  transform: translateX(calc(var(--index) * (100% + var(--gap))));
}
.plugin-tabs button {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 12px 0;
  font-weight: 550;
  font-size: 14px;
  line-height: 1.5;
  color: var(--vp-c-text-2);
  border-radius: 16px;
}
.plugin-tabs button:is([aria-selected=true], :hover) { color: var(--vp-c-brand-1); }
.plugin-mark, .plugin-mark i { display: inline-flex; align-items: center; justify-content: center; }
.plugin-mark { height: 44px; color: var(--vp-c-brand-1); }
.plugin-mark:not(.stack) { aspect-ratio: 1; border-radius: 30%; }
.plugin-tabs [aria-selected=true] .plugin-mark:not(.stack, :has(img)) { color: var(--primary-text); background: var(--button-primary-bg); }
.plugin-mark img { width: 28px; height: 28px; object-fit: contain; }
.plugin-tabs svg, .plugin-deck svg { width: 1.2em; height: 1.2em; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; fill: none; flex: none; }
.plugin-mark svg { width: 62%; height: 62%; }
.stack i { width: 37px; aspect-ratio: 1; background: var(--vp-c-bg-elv); box-shadow: 0 0 0 1px var(--vp-c-divider), 0 4px 12px #20315a12; border-radius: 30%; }
.stack i + i { margin-left: -7px; }
.stack img { width: 62%; height: 62%; }
.stack i:first-child { transform: rotate(-10deg); }
.stack i:nth-child(2) { z-index: 1; transform: translateY(-4px); }
.stack i:last-child { transform: rotate(10deg); }

.plugin-deck {
  display: grid;
  padding: clamp(22px, 2vw, 38px) clamp(22px, 2vw, 38px) clamp(22px, 2vw, 38px) clamp(34px, 4vw, 76px);
  border-radius: 26px;
  overflow: clip;
  background: radial-gradient(ellipse at 92% 76%, var(--vp-c-brand-soft), transparent 64%), var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  box-shadow: 0 14px 40px #26558f0d;
}
/* 面板共用一格，切换时保留最高内容的高度，避免下方入口跳动。 */
.plugin-panel { grid-area: 1 / 1; display: grid; grid-template-columns: minmax(0, .95fr) minmax(0, 1.4fr); align-items: center; column-gap: 4%; }
.plugin-panel[aria-hidden=true] { visibility: hidden; pointer-events: none; }
.plugin-copy h3 { font-size: clamp(28px, 2.4vw, 46px); font-weight: 700; line-height: 1.35; letter-spacing: -.04em; margin: 16px 0 12px; }
.plugin-copy p { font-size: clamp(15px, 1.15vw, 20px); color: var(--vp-c-text-2); line-height: 1.85; max-width: 27em; }
.plugin-copy .version-note { font-size: 14px; font-weight: 550; color: var(--vp-c-brand-1); }
.card-actions { align-items: center; gap: 12px 18px; margin-top: 28px; }
.card-actions .primary { padding: 11px 20px; gap: 8px; border-radius: 13px; }
.plugin-art { position: relative; width: 100%; aspect-ratio: 16/9; border-radius: 15px; overflow: hidden; }
.preview-image { background: #151a21; box-shadow: 0 12px 32px #12376521; }
.preview-image img { width: 100%; height: 100%; object-fit: contain; }
.preview-image span { position: absolute; display: flex; align-items: center; gap: 7px; left: 18px; bottom: 18px; padding: 8px 16px; font-size: 14px; border-radius: 40px; background: #111c2ee6; color: white; border: 1px solid #ffffff47; }
.preview-image svg { width: 14px; height: 14px; fill: currentColor; }
.preview-points { display: flex; align-items: center; justify-content: center; background: var(--vp-c-brand-soft); padding: 18px; gap: 9%; }
.preview-points .plugin-mark { flex: none; background: var(--vp-c-bg-elv); width: clamp(60px, 7vw, 120px); height: auto; box-shadow: var(--card-shadow); }
.preview-points .plugin-mark img { width: 60%; height: 60%; }
.preview-points li { display: flex; align-items: center; gap: 10px; font-size: clamp(14px, 1.1vw, 18px); padding-block: 8px; }
.preview-points li svg { color: var(--vp-c-brand-1); }
.plugin-compatibility { margin-top: 22px; text-align: center; color: var(--vp-c-text-2); line-height: 1.8; font-size: 14px; }
.plugin-compatibility a, .viewer-toolbar button { color: var(--vp-c-brand-1); }
.plugin-viewer { width: min(94vw, 1160px); max-height: 92svh; margin: auto; padding: 0; color: var(--vp-c-text-1); border: none; border-radius: 22px; background: var(--vp-c-bg-elv); }
.plugin-viewer::backdrop { background: #071329a8; backdrop-filter: blur(10px); }
:global(html:has(.plugin-viewer[open])) { overflow: hidden; }
.viewer-contents { padding: 16px clamp(14px, 2vw, 30px) 24px; }
.viewer-toolbar { display: flex; align-items: center; gap: 12px; margin-bottom: 14px; font-size: 14px; }
.viewer-toolbar strong { margin-right: auto; }
.viewer-close { border-radius: 50%; width: 34px; height: 34px; font-size: 22px; background: var(--vp-c-brand-soft); }
.viewer-contents > video { width: 100%; max-height: 70svh; border-radius: 12px; background: #10151a; }

@media (prefers-reduced-motion: no-preference) {
  .plugin-tabs::before { transition: transform 420ms var(--ease-out); }
  .plugin-tabs button, .plugin-mark, .stack i, .preview-image img, .preview-image span, .card-actions svg, .viewer-close {
    transition: transform 260ms var(--ease-out), background-color 180ms, color 180ms;
  }
  .plugin-tabs [aria-selected=true] .plugin-mark { animation: mark-in 460ms var(--ease-out); }
  .plugin-panel { transition: visibility 0s; }
  .plugin-panel[aria-hidden=true] { transition-delay: 180ms; }
  .plugin-copy, .plugin-art { transition: transform 450ms var(--ease-out) 70ms, opacity 280ms ease-out 80ms; }
  .plugin-art { transition-delay: 100ms; }
  .plugin-panel[aria-hidden=true] :is(.plugin-copy, .plugin-art) {
    opacity: 0;
    transform: translateX(calc(var(--shift) * 48px));
    transition: transform 180ms ease-in, opacity 150ms ease-out;
  }
  .plugin-panel[aria-hidden=false] .preview-points li { animation: point-in 380ms var(--ease-out) var(--delay, 140ms) backwards; }
  .preview-points li:nth-child(2) { --delay: 200ms; }
  .preview-points li:nth-child(3) { --delay: 260ms; }
  .plugin-viewer, .plugin-viewer::backdrop {
    opacity: 0;
    transition: opacity 210ms, scale 270ms var(--ease-out), display 270ms allow-discrete, overlay 270ms allow-discrete;
  }
  .plugin-viewer { scale: .94; }
  .plugin-viewer[open], .plugin-viewer[open]::backdrop { opacity: 1; }
  .plugin-viewer[open] { scale: 1; }
  @starting-style {
    .plugin-viewer[open], .plugin-viewer[open]::backdrop { opacity: 0; }
    .plugin-viewer[open] { scale: .94; }
  }
  .viewer-contents > video, .viewer-contents > .platform-preview { animation: point-in 300ms var(--ease-out); }
  @keyframes mark-in { 0% { transform: scale(.82); } 50% { transform: translateY(-5px) scale(1.09); } }
  @keyframes point-in { from { opacity: 0; transform: translateY(14px); } }
  @media (hover: hover) {
    .plugin-tabs button:hover .plugin-mark, .preview-image:hover span { transform: translateY(-4px); }
    .plugin-tabs button:hover i:first-child { transform: translateX(-3px) rotate(-16deg); }
    .plugin-tabs button:hover i:last-child { transform: translateX(3px) rotate(16deg); }
    .preview-image:hover img { transform: scale(1.035); }
    .card-actions .primary:hover svg { transform: translateY(3px); }
  }
  .plugin-tabs button:active, .viewer-close:active, .preview-image:active span { transform: scale(.94); }
}
@media (max-width: 1100px) {
  .stack i { width: 31px; }
  .plugin-tabs { --gap: 4px; }
}
@media (max-width: 960px) {
  .plugin-tabs { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .plugin-tabs::before { transform: translate(calc(var(--column) * (100% + var(--gap))), calc(var(--row) * (100% + var(--gap)))); }
  .plugin-deck { padding: 24px; }
  .card-actions { margin-top: 18px; }
  .plugin-panel { column-gap: 20px; }
  .preview-points { gap: 12px; }
  .preview-points li { padding-block: 4px; }
}
@media (max-width: 760px) {
  .plugin-heading { margin-bottom: 18px; }
  .plugin-heading a { font-size: 13px; margin-top: 10px; }
  .plugin-tabs { margin-bottom: 14px; }
  .plugin-tabs button { font-size: 12px; gap: 3px; padding: 6px 0; }
  .plugin-mark { height: 36px; }
  .plugin-mark img { width: 23px; height: 23px; }
  .stack i { width: 25px; }
  .stack img { width: 16px; height: 16px; }
  .plugin-deck { padding: 20px 16px; border-radius: 20px; }
  .plugin-panel { grid-template-columns: minmax(0, 1fr); align-content: space-between; gap: 20px; }
  .plugin-copy .version-note { font-size: 12px; }
  .plugin-copy h3 { font-size: 24px; margin: 6px 0; }
  .plugin-copy p { font-size: 14px; line-height: 1.65; }
  .card-actions .primary { font-size: 14px; padding: 10px 14px; }
  .preview-image span { left: 12px; bottom: 12px; font-size: 12px; padding: 5px 12px; }
  .preview-points { font-size: 13px; padding: 12px; }
  .preview-points li { font-size: 13px; gap: 5px; }
  .plugin-compatibility, .viewer-toolbar { font-size: 12px; }
}
@media (max-width: 370px) {
  .plugin-tabs button { font-size: 11px; }
  .preview-points .plugin-mark { width: 44px; }
}
</style>
