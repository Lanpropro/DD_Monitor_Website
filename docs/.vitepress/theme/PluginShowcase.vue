<script setup>
import { computed, ref } from 'vue'
import { withBase } from 'vitepress'
import { displayPlugins } from '../../data/plugin-display.mjs'
import previews from '../../data/platform-previews.json'
import PluginRecording from './PluginRecording.vue'
import { defaultPluginIcon, pluginIcons as icons } from './plugin-icons.mjs'

const labels = {
  domestic_live: '国内直播', global_live: '海外直播', bili_watchlater: '稍后再看',
  wall_spatial_audio: '空间音频', vup_radar: 'VUP 雷达', high_energy_radar: '高能雷达', danmaku_history: '弹幕历史'
}
const highlights = {
  wall_spatial_audio: ['声音跟随画面位置', '耳机支持上下左右定位', '单格全屏时声音居中'],
  vup_radar: ['追踪虚拟主播开播状态', '批量添加直播间', '自动填补空位'],
  local_audio_replay: ['搭配 VUP 雷达使用', '最多预录 32 个直播间', '上墙后回听之前的声音'],
  high_energy_radar: ['高亮弹幕突增的画面', '汇总观众反应', '用即时回放回看爆点'],
  danmaku_history: ['自动补入最近 3 分钟的文字弹幕', '最多显示 30 条', '沿用弹幕屏蔽规则'],
  m3u_live: ['电视预设', 'M3U 频道', 'HLS 直播'],
  live_translate: ['选择直播间音轨', '本地语音识别', '双语字幕显示']
}
// 首页先展示带录屏的插件，目录和下载页继续使用原顺序。
const order = ['match_sync', 'domestic_live', 'global_live', 'bili_watchlater', 'live_translate', 'ddtracker', 'm3u_live', 'proxy_control']
const rank = plugin => order.includes(plugin.id) ? order.indexOf(plugin.id) : order.length
const plugins = [...displayPlugins].sort((a, b) => rank(a) - rank(b))
const columns = Math.ceil(plugins.length / Math.ceil(plugins.length / 8))
// 末行居中，指示底板和按钮共用相同的半格偏移。
function indent(index, width) {
  return Math.max(0, (Math.floor(index / width) + 1) * width - plugins.length) / 2
}
const active = ref(0)
const selected = computed(() => plugins[active.value])

function move(event, index) {
  const keys = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: plugins.length - 1 }
  if (!Object.hasOwn(keys, event.key) || event.ctrlKey || event.altKey || event.metaKey) return
  event.preventDefault()
  active.value = (keys[event.key] + plugins.length) % plugins.length
  event.currentTarget.parentElement.querySelectorAll('[role=tab]')[active.value].focus()
}
</script>

<template>
  <header class="plugin-heading" data-reveal>
    <h2 class="showcase-title" id="plugins-title">让直播墙，<span>多一点可能。</span></h2>
    <a class="detail-link" :href="withBase('/plugins/')">全部插件与安装说明 ↗</a>
  </header>
  <div class="plugin-tabs" role="tablist" aria-label="插件扩展" data-reveal data-reveal-delay="60"
    :style="{ '--count': columns, '--wide-column': active % columns + indent(active, columns), '--wide-row': Math.floor(active / columns),
      '--column': active % 4 + indent(active, 4), '--row': Math.floor(active / 4) }">
    <button v-for="(plugin, i) in plugins" :key="plugin.id" role="tab" :id="'tab-' + plugin.id" :aria-label="plugin.name"
      :style="{ '--indent': indent(i, columns), '--small-indent': indent(i, 4) }"
      :aria-controls="'panel-' + plugin.id" :aria-selected="active === i" :tabindex="active === i ? 0 : -1"
      @click="active = i" @keydown="move($event, i)">
      <span class="plugin-mark" :class="{ stack: plugin.platformPlugins }" aria-hidden="true">
        <svg v-if="icons[plugin.id] || !plugin.icons.length" viewBox="0 0 24 24"><path :d="icons[plugin.id] || defaultPluginIcon" /></svg>
        <i v-else v-for="image in plugin.icons.slice(0, 3)" :key="image"><img :src="withBase('/platforms/' + image)" alt="" /></i>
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
      <div v-if="previews[plugin.id] || plugin.id === 'match_sync'" class="plugin-art recording-slot">
        <PluginRecording v-if="plugin === selected" :plugin="plugin" />
      </div>
      <div v-else class="plugin-art preview-points">
        <span class="plugin-mark" aria-hidden="true">
          <img v-if="plugin.icons[0]" :src="withBase('/platforms/' + plugin.icons[0])" alt="" />
          <svg v-else viewBox="0 0 24 24"><path :d="icons[plugin.id] || defaultPluginIcon"/></svg>
        </span>
        <ul><li v-for="point in highlights[plugin.id] || plugin.features" :key="point">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 12 5 5L20 6"/></svg>{{ point }}
        </li></ul>
      </div>
    </article>
  </div>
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
  transform: translate(calc(var(--wide-column) * (100% + var(--gap))), calc(var(--wide-row) * (100% + var(--gap))));
}
.plugin-tabs button {
  position: relative;
  left: calc(var(--indent) * (100% + var(--gap)));
  overflow-wrap: anywhere;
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
.plugin-art { position: relative; width: 100%; min-width: 0; }
/* 未选中时只保留录屏和工具栏的高度，不加载其他视频。 */
.recording-slot { --recording-tools-height: 34px; --recording-tools-gap: 12px; }
.recording-slot:empty::before { content: ""; display: block; aspect-ratio: 16/9; margin-bottom: calc(var(--recording-tools-height) + var(--recording-tools-gap)); }
.preview-points { aspect-ratio: 16/9; border-radius: 15px; overflow: hidden; display: flex; align-items: center; justify-content: center; background: var(--vp-c-brand-soft); padding: 18px; gap: 9%; }
.preview-points .plugin-mark { flex: none; background: var(--vp-c-bg-elv); width: clamp(60px, 7vw, 120px); height: auto; box-shadow: var(--card-shadow); }
.preview-points .plugin-mark img { width: 60%; height: 60%; }
.preview-points li { display: flex; align-items: center; gap: 10px; font-size: clamp(14px, 1.1vw, 18px); padding-block: 8px; }
.preview-points li svg { color: var(--vp-c-brand-1); }
.plugin-compatibility { margin-top: 22px; text-align: center; color: var(--vp-c-text-2); line-height: 1.8; font-size: 14px; }
.plugin-compatibility a { color: var(--vp-c-brand-1); }

@media (prefers-reduced-motion: no-preference) {
  .plugin-tabs::before { transition: transform 420ms var(--ease-out); }
  .plugin-tabs button, .plugin-mark, .stack i, .card-actions svg {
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
  @keyframes mark-in { 0% { transform: scale(.82); } 50% { transform: translateY(-5px) scale(1.09); } }
  @keyframes point-in { from { opacity: 0; transform: translateY(14px); } }
  @media (hover: hover) {
    .plugin-tabs button:hover .plugin-mark { transform: translateY(-4px); }
    .plugin-tabs button:hover i:first-child { transform: translateX(-3px) rotate(-16deg); }
    .plugin-tabs button:hover i:last-child { transform: translateX(3px) rotate(16deg); }
    .card-actions .primary:hover svg { transform: translateY(3px); }
  }
  .plugin-tabs button:active { transform: scale(.94); }
}
@media (max-width: 1100px) {
  .stack i { width: 31px; }
  .plugin-tabs { --gap: 4px; }
}
@media (max-width: 960px) {
  .plugin-tabs { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .plugin-tabs button { left: calc(var(--small-indent) * (100% + var(--gap))); }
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
  .preview-points { font-size: 13px; padding: 12px; }
  .preview-points li { font-size: 13px; gap: 5px; }
  .plugin-compatibility { font-size: 12px; }
}
@media (max-width: 370px) {
  .plugin-tabs button { font-size: 11px; }
  .preview-points .plugin-mark { width: 44px; }
}
</style>
