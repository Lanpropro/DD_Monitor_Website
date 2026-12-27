<script setup>
import { useData } from 'vitepress'
import versions from '../../data/software-history.json'
import current from '../../data/software-release.json'

const { hash } = useData()

function versionLabel(tag) {
  return tag.replace('-hotfix.', ' · Hotfix ')
}

function jumpToVersion(event) {
  const menu = event.target
  document.getElementById(menu.value)?.focus({ preventScroll: true })
  location.hash = menu.value
  menu.value = ''
}
</script>

<template>
  <div class="doc-meta">
    <span>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4v6h6M4 9a9 9 0 1 1 1 9M12 7v5l3 2"/></svg>
      共 {{ versions.length }} 个版本
    </span>
    <label class="version-jump">
      <select aria-label="跳转到版本" @change="jumpToVersion">
        <option value="" disabled selected>跳转版本</option>
        <option v-for="item in versions" :key="item.tag" :value="item.tag">{{ versionLabel(item.tag) }}</option>
      </select>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
    </label>
  </div>
  <div class="release-timeline">
    <article v-for="item in versions" :id="item.tag" :key="item.tag" class="release-entry" tabindex="-1"
      :aria-labelledby="'title-' + item.tag" :aria-current="hash === '#' + item.tag ? 'location' : undefined">
      <header>
        <h2 :id="'title-' + item.tag">
          <a :href="'#' + item.tag">{{ versionLabel(item.tag) }}</a>
          <span v-if="item.tag === current.tag" class="latest">当前正式版</span>
        </h2>
        <time :datetime="item.publishedOn">发布于 {{ item.publishedOn.split('-').map(Number).join('/') }}</time>
      </header>
      <ul v-if="item.changes.length">
        <li v-for="(change, i) in item.changes" :key="i">{{ change }}</li>
      </ul>
      <footer>
        <a :href="item.release" target="_blank" rel="noopener noreferrer" :aria-label="item.tag + ' GitHub 原文'">
          GitHub 原文 ↗
        </a>
        <a v-if="item.tag === current.tag" class="action primary" :href="current.mirror || current.download">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>
          下载 {{ item.tag }}
        </a>
      </footer>
    </article>
  </div>
</template>

<style>
:root:not(.dark) .changelog-page {
  --vp-c-bg: white;
  --vp-c-bg-soft: #f6f7f9;
  --vp-c-text-1: #303947;
  --vp-c-text-2: #596371;
  --vp-c-divider: #e1e5eb;
  background: var(--vp-c-bg);
}
.changelog { max-width: 968px; margin: auto; padding: 46px 24px 76px; }
.changelog h1 { font-size: clamp(24px, 3vw, 30px); line-height: 1.4; font-weight: 700; letter-spacing: -.025em; }
.changelog h1 .header-anchor { display: none; }
.changelog .doc-meta { margin: 22px 0 32px; }
@media (max-width: 640px) {
  .changelog { padding: 24px 16px 54px; }
}
</style>

<style scoped>
.version-jump { position: relative; color: var(--vp-c-brand-1); }
.version-jump select { appearance: none; width: 104px; padding: 5px 26px 5px 12px; border-radius: 6px; background: var(--vp-c-bg-soft); color: inherit; cursor: pointer; }
.version-jump svg { position: absolute; right: 9px; pointer-events: none; }
.release-timeline { position: relative; max-width: 800px; margin: auto; padding-left: 32px; }
.release-timeline::before { content: ""; position: absolute; inset: 0 auto 0 0; width: 2px; background: var(--vp-c-divider); }
.release-entry {
  position: relative;
  padding: 16px 20px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 9px;
  background: var(--vp-c-bg-soft);
  scroll-margin-top: calc(var(--vp-nav-height) + 24px);
  break-inside: avoid;
}
.release-entry + .release-entry { margin-top: 28px; }
.release-entry::before {
  content: ""; position: absolute; top: 8px; left: -37px; width: 10px; height: 10px; border-radius: 50%;
  background: var(--vp-c-brand-1); box-shadow: 0 0 0 4px var(--vp-c-bg);
}
.release-entry[aria-current] { border-color: var(--vp-c-brand-1); }
.release-entry:focus:not(:focus-visible) { outline: none; }
header, footer, h2 { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 12px; }
header { justify-content: space-between; }
h2 { font-size: 21px; line-height: 1.45; font-weight: 650; }
h2 a:hover { color: var(--vp-c-brand-1); }
.latest { padding: 3px 8px; color: var(--vp-c-brand-1); background: var(--vp-c-brand-soft); border-radius: 6px; font-size: 12px; font-weight: 550; }
time { color: var(--vp-c-text-2); font-size: 14px; font-variant-numeric: tabular-nums; }
ul { margin: 14px 0 20px; list-style: disc; padding-left: 18px; }
li { font-size: 15px; line-height: 1.85; overflow-wrap: anywhere; }
li + li { margin-top: 5px; }
li::marker { color: var(--vp-c-text-3); font-size: .8em; }
footer { border-top: 1px solid var(--vp-c-divider); justify-content: flex-end; padding-top: 14px; font-size: 14px; }
header + footer { margin-top: 20px; }
footer a:first-child { color: var(--vp-c-brand-1); }
footer a:first-child:hover { text-decoration: underline; text-underline-offset: 4px; }
footer .action { margin-left: auto; padding: 10px 15px; border-radius: 8px; font-size: 14px; gap: 7px; }
footer svg { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
@media (max-width: 640px) {
  .release-timeline { padding-left: 16px; }
  .release-entry { padding: 14px; }
  .release-entry::before { left: -20px; width: 8px; height: 8px; }
  .release-entry + .release-entry { margin-top: 18px; }
  h2 { font-size: 18px; }
  time, footer, footer .action { font-size: 13px; }
  li { font-size: 14px; }
  footer .action { padding: 9px; }
}
</style>
