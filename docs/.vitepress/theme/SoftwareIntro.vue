<script setup>
import { withBase } from 'vitepress'
import release from '../../data/software-release.json'

const features = [
  { title: '多画面布局', href: '#多画面与布局', text: '最多同时管理 16 路直播，自由调整比例。', path: 'M3 4h18v16H3z M14 4v16 M14 12h7' },
  { title: '多路录制', href: '#一边观看-一边多路录制', text: '手动录制，或按时段和直播标题自动录制。', path: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0' },
  { title: '弹幕与回放', href: '#从监控到回看', text: '集中阅读弹幕，单独回看某一路直播。', path: 'M5 4h14a2 2 0 0 1 2 2v11H9l-5 4v-4H3V6a2 2 0 0 1 2-2 M8 9h8 M8 13h5' }
]
</script>

<template>
  <header class="software-intro">
    <div class="software-overview">
      <div>
        <a class="software-version" :href="release.release">DD 监控室 CE　·　{{ release.tag }}</a>
        <h1 id="一间属于你的直播监控室">一间属于你的<span>直播监控室。</span></h1>
        <p>把多路直播放在同一个窗口里，分别调节画质和声音，随时录下想保留的画面。</p>
        <div class="card-actions">
          <a class="action primary" :href="withBase('/download')">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></svg>下载 Windows 版
          </a>
          <a class="action secondary" :href="withBase('/guide#启动软件')">快速上手 →</a>
        </div>
      </div>
      <a class="software-preview" :href="withBase('/screenshots/landscape.webp')" target="_blank" rel="noopener noreferrer" aria-label="在新标签页查看软件横屏布局原图">
        <img :src="withBase('/screenshots/landscape.webp')" alt="软件横屏大带小布局" width="1920" height="1064" />
      </a>
    </div>
    <nav class="feature-links" aria-label="软件功能">
      <a v-for="feature in features" :key="feature.href" :href="feature.href">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="feature.path"/></svg>
        <span aria-hidden="true">↗</span>
        <strong>{{ feature.title }}</strong>
        <p>{{ feature.text }}</p>
      </a>
    </nav>
  </header>
</template>

<style scoped>
.software-intro { max-width: 1112px; margin: auto; }
.software-overview { display: grid; grid-template-columns: .82fr 1.18fr; align-items: center; gap: 44px; padding: 22px 0 clamp(36px, 6vh, 68px); }
.software-version { display: inline-flex; align-items: center; gap: 10px; color: var(--vp-c-brand-1); font-weight: 650; font-size: 14px; }
.software-version::before { content: ''; width: 7px; height: 7px; border-radius: 50%; background: var(--accent-dot); box-shadow: 0 0 0 4px #ff68941a; }
.dark .software-version::before { background: var(--vp-c-brand-1); box-shadow: 0 0 0 4px var(--vp-c-brand-soft); }
.software-version:hover { text-decoration: underline; text-underline-offset: 4px; }
h1 { font-size: clamp(36px, 4vw, 52px); font-weight: 800; line-height: 1.25; letter-spacing: -.04em; margin: 18px 0; }
h1 span { display: block; color: var(--vp-c-brand-1); }
p { color: var(--vp-c-text-2); text-wrap: pretty; }
.software-overview p { font-size: 17px; line-height: 1.85; margin: 0 0 26px; max-width: 25em; }
.action { border-radius: 14px; gap: 8px; }
svg { flex: none; width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.software-preview, .feature-links a { background: var(--vp-c-bg-soft); border: 1px solid var(--vp-c-divider); border-radius: 18px; }
.software-preview { display: block; padding: 8px; box-shadow: 0 16px 48px #214b7a1a; cursor: zoom-in; }
.software-preview img { width: 100%; height: auto; border-radius: 11px; }
.feature-links { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; margin-bottom: 48px; }
.feature-links a { display: grid; grid-template-columns: 1fr auto; align-content: start; gap: 10px; padding: 22px 24px; }
.feature-links svg { width: 27px; height: 27px; color: var(--vp-c-brand-1); }
.feature-links span { color: var(--vp-c-brand-1); font-size: 18px; }
.feature-links strong { grid-column: 1 / -1; font-size: 20px; }
.feature-links p { grid-column: 1 / -1; font-size: 15px; margin: 0; line-height: 1.6; }
@media (hover: hover) {
  .feature-links a:hover, .software-preview:hover { border-color: var(--vp-c-brand-1); }
}
@media (prefers-reduced-motion: no-preference) {
  .feature-links a, .feature-links span, .software-preview { transition: transform 220ms var(--ease-out), border-color 200ms; }
  .feature-links a:hover, .software-preview:hover { transform: translateY(-3px); }
  .feature-links a:hover span { transform: translate(2px, -2px); }
}
@media (max-width: 940px) {
  .software-overview { gap: 22px; grid-template-columns: 1fr 1.2fr; padding-top: 0; }
  .action { padding-inline: 14px; font-size: 14px; }
  .feature-links { gap: 12px; }
  .feature-links a { padding: 18px; }
}
@media (max-width: 760px) {
  .software-overview { grid-template-columns: 1fr; padding-bottom: 24px; }
  .software-overview p { font-size: 15px; margin-bottom: 18px; }
  h1 { margin: 12px 0; }
  .card-actions { gap: 8px; }
  .action { padding: 10px; gap: 5px; min-height: 44px; }
  .feature-links { gap: 8px; margin-bottom: 30px; }
  .feature-links a { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 12px 0; border-radius: 13px; }
  .feature-links strong { font-size: clamp(13px, 3.6vw, 16px); }
  .feature-links svg { width: 22px; height: 22px; }
  .feature-links span, .feature-links p { display: none; }
}
@media (max-width: 360px) {
  .action { font-size: 13px; padding-inline: 8px; }
  .action svg { width: 16px; }
}
@media (max-width: 760px) and (max-height: 800px), (min-width: 421px) and (max-width: 760px) {
  .software-intro { display: grid; gap: 20px; margin-bottom: 30px; }
  .software-overview { display: contents; }
  .software-preview { grid-row: 3; }
  .feature-links { margin-bottom: 0; }
}
</style>
