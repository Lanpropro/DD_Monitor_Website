<script setup>
import { withBase } from 'vitepress'
import { onMounted, onUnmounted, ref } from 'vue'

const shots = [
  { file: 'landscape.webp', width: 1920, height: 1064, label: '横屏观看', caption: '主画面放大，其他直播同屏看。', icon: 'M3 4h18v16H3zM15 4v16m0-8h6' },
  { file: 'danmaku.webp', width: 1920, height: 1064, label: '弹幕布局', caption: '边看直播，边看观众在聊什么。', icon: 'M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-6l-5 3v-3H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm2 5h10M7 13h6' },
  { file: 'portrait.webp', width: 1080, height: 1702, label: '竖屏布局', caption: '换到竖屏，让画面上下排开。', icon: 'M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm3 16h2' }
]
const active = ref(0)
const previous = ref(-1)
const reel = ref(null)
const viewer = ref(null)
let observer, manual, timer
let visible = false
let hovered = false
let focused = false

function schedule() {
  clearTimeout(timer)
  if (!visible || hovered || focused || manual.matches || document.hidden || viewer.value.open) return
  timer = setTimeout(() => selectShot(active.value + 1), 5000)
}

function selectShot(index) {
  const next = (index + shots.length) % shots.length
  if (next !== active.value) previous.value = active.value
  active.value = next
  schedule()
}

defineExpose({ selectShot })

function position(index) {
  if (active.value === index) return 'center'
  return (active.value + 1) % shots.length === index ? 'right' : 'left'
}

function openShot(index) {
  if (active.value !== index) return selectShot(index)
  clearTimeout(timer)
  viewer.value.showModal()
}

function hover(value) {
  hovered = value
  schedule()
}
function focus(value) {
  focused = value
  schedule()
}

onMounted(() => {
  // 窄屏竖图要占用更多高度，只在用户主动切换时调整版面。
  manual = window.matchMedia('(prefers-reduced-motion: reduce), (max-width: 760px)')
  manual.addEventListener('change', schedule)
  document.addEventListener('visibilitychange', schedule)
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= .5
      schedule()
    }, { threshold: .5 })
    observer.observe(reel.value)
  }
})
onUnmounted(() => {
  clearTimeout(timer)
  observer?.disconnect()
  manual.removeEventListener('change', schedule)
  document.removeEventListener('visibilitychange', schedule)
})
</script>

<template>
  <section id="layouts" class="gallery" aria-labelledby="gallery-title" @focusin="focus(true)" @focusout="focus(false)">
    <h2 id="gallery-title">把喜欢的直播，<span>放在一起。</span></h2>
    <div class="gallery-tabs" :style="{ '--active': active }" role="group" aria-label="截图布局" @pointerenter="hover(true)" @pointerleave="hover(false)">
      <button v-for="(shot, i) in shots" :key="shot.file" :aria-pressed="active === i" @click="selectShot(i)">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="shot.icon" /></svg>{{ shot.label }}
      </button>
    </div>
    <p class="gallery-caption"><span :key="active">{{ shots[active].caption }}</span></p>
    <div ref="reel" class="gallery-reel" :class="{ 'is-portrait': shots[active].height > shots[active].width }"
      @pointerenter="hover(true)" @pointerleave="hover(false)">
      <button v-for="(shot, i) in shots" :key="shot.file" class="gallery-panel"
        :data-position="position(i)" :class="{ vertical: shot.height > shot.width, outgoing: previous === i }"
        :style="{ '--ratio': shot.width / shot.height }" :tabindex="active === i ? 0 : -1"
        :aria-label="(active === i ? '放大' : '切换至') + shot.label + '截图'" @click="openShot(i)">
        <span class="window-label">
          <img :src="withBase('/app-icon.png')" width="22" height="22" alt="" />
          <span>DD 监控室 CE</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5" /></svg>
        </span>
        <img class="software-shot" loading="lazy" fetchpriority="low" :src="withBase('/screenshots/' + shot.file)" :alt="shot.label"
          :width="shot.width" :height="shot.height" draggable="false" />
      </button>
      <button class="gallery-arrow previous" aria-label="上一张截图" @click="selectShot(active - 1)">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6" /></svg>
      </button>
      <button class="gallery-arrow next" aria-label="下一张截图" @click="selectShot(active + 1)">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" /></svg>
      </button>
    </div>
    <dialog ref="viewer" :aria-label="shots[active].label + '大图'" @close="schedule" @click.self="viewer.close()">
      <button class="close-viewer" aria-label="关闭大图" @click="viewer.close()">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
      </button>
      <img loading="lazy" :src="withBase('/screenshots/' + shots[active].file)" :alt="shots[active].label" />
    </dialog>
  </section>
</template>

<style scoped>
.gallery {
  --blue-light: #58b7ff26;
  --side-light: var(--blue-light);
  padding: clamp(50px, 6svh, 90px) 0 clamp(36px, 5vw, 94px);
  text-align: center;
  overflow: clip;
  background:
    radial-gradient(ellipse at 28% 49%, var(--blue-light), transparent 47%),
    radial-gradient(ellipse at 72% 48%, var(--side-light), transparent 46%);
}
.dark .gallery { --blue-light: #087cba59; --side-light: #6639d661; }
.gallery h2 { font-size: clamp(34px, 3.25vw, 74px); line-height: 1.26; font-weight: 750; letter-spacing: -.045em; }
.gallery h2 span { color: var(--vp-c-brand-1); }
.dark .gallery h2 span {
  background: linear-gradient(110deg, #71daff, #84afff 60%, #c7b4ff);
  background-clip: text;
  -webkit-text-fill-color: transparent;
}
.gallery svg { width: 1.35em; height: 1.35em; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linejoin: round; stroke-linecap: round; }
.gallery-tabs {
  --gap: 5px;
  display: inline-grid;
  grid-template-columns: repeat(3, 1fr);
  position: relative;
  align-items: center;
  margin: clamp(16px, 1.3vw, 32px) auto 0;
  border-radius: 48px;
  padding: 5px;
  gap: var(--gap);
  background: color-mix(in srgb, var(--vp-c-bg) 78%, transparent);
  border: 1px solid var(--vp-c-divider);
}
/* 选中底色从第一个网格单元出发，切换中途再点击也能从当前位置转向。 */
.gallery-tabs::before {
  content: "";
  position: absolute;
  grid-area: 1 / 1 / 2 / 2;
  place-self: stretch;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  background: var(--button-primary-bg);
  transform: translateX(calc(var(--active) * (100% + var(--gap))));
}
.gallery-tabs button {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: .5em;
  font-size: clamp(14px, 1vw, 20px);
  min-height: 42px;
  font-weight: 550;
  padding: .65em 1.4em;
  border-radius: 40px;
  color: var(--vp-c-text-2);
}
.gallery-tabs button[aria-pressed=true] { color: var(--primary-text); }
.gallery-caption { margin: 12px 0 clamp(22px, 1.65vw, 40px); font-size: clamp(14px, 1vw, 20px); line-height: 1.6; color: var(--vp-c-text-2); }
/* 三张图共用基准高度，宽度由原图比例决定。竖图作为侧图时也不裁切。 */
.gallery-reel {
  --controls-height: clamp(310px, 11vw + 6svh + 95px, 416px);
  --image-height: min(31vw, clamp(210px, 100svh - var(--vp-nav-height) - var(--controls-height), 720px));
  --bar: clamp(36px, 2.6vw, 52px);
  --reel-width: calc(var(--image-height) * 3);
  width: var(--reel-width);
  height: calc(var(--image-height) + var(--bar));
  position: relative;
  margin-inline: auto;
  perspective: calc(var(--image-height) * 4);
}
.gallery-panel {
  --offset: calc(var(--reel-width) * .23);
  position: absolute;
  width: calc(var(--image-height) * var(--ratio));
  left: 50%;
  top: 0;
  transform: translateX(-50%);
  background: var(--vp-c-bg-elv);
  border-radius: clamp(12px, 1vw, 24px);
  box-shadow: 0 24px 64px #080b1e45, 0 0 0 1px var(--vp-c-divider);
  overflow: hidden;
  cursor: zoom-in;
  z-index: 2;
}
.software-shot { display: block; width: 100%; height: auto; object-fit: contain; }
.window-label {
  display: flex;
  align-items: center;
  gap: .65em;
  height: var(--bar);
  padding: 0 1em;
  font-size: clamp(12px, .86vw, 19px);
  white-space: nowrap;
}
.window-label span { overflow: hidden; text-overflow: ellipsis; }
.window-label img { width: 1.5em; height: 1.5em; }
.window-label svg { margin-left: auto; }
/* 侧图只蒙一层底色。轮换到另一侧的第三张图从后面经过，不能透出。 */
.gallery-panel::after { content: ""; position: absolute; inset: 0; background: var(--vp-c-bg); opacity: 0; pointer-events: none; }
.gallery-panel:not([data-position=center]) { cursor: pointer; z-index: 0; }
.gallery-panel:not([data-position=center])::after { opacity: .4; }
.gallery-panel.outgoing { z-index: 1; }
.gallery-panel:not([data-position=center]) .window-label svg { opacity: 0; }
.gallery-panel.vertical { --offset: calc(var(--reel-width) * .4); }
.gallery-panel[data-position=left] { transform: translateX(calc(-50% - var(--offset))) rotateY(18deg) scale(.8); }
.gallery-panel[data-position=right] { transform: translateX(calc(-50% + var(--offset))) rotateY(-18deg) scale(.8); }
.gallery-arrow, .close-viewer {
  position: absolute;
  display: grid;
  place-items: center;
  width: clamp(42px, 3.1vw, 60px);
  aspect-ratio: 1;
  font-size: 17px;
  border-radius: 50%;
  background: #101a32d9;
  color: white;
  border: 1px solid #ffffff55;
  z-index: 3;
}
.gallery-arrow { top: 50%; transform: translateY(-50%); }
.previous { left: 4%; }
.next { right: 4%; }
@media (hover: hover) and (pointer: fine) {
  .gallery-tabs button[aria-pressed=false]:hover { color: var(--vp-c-brand-1); }
  .gallery-panel:not([data-position=center]):hover::after { opacity: .15; }
  .gallery-arrow:hover, .close-viewer:hover { background: #234669; }
}
dialog {
  position: fixed;
  margin: auto;
  padding: 0;
  border: 0;
  border-radius: 14px;
  max-width: 96vw;
  max-height: 94svh;
  background: var(--vp-c-bg-elv);
}
dialog::backdrop { background: #040a1ad9; backdrop-filter: blur(12px); }
dialog img { display: block; max-width: 96vw; max-height: 94svh; width: auto; height: auto; object-fit: contain; }
.close-viewer { top: 12px; right: 12px; }
:global(html:has(.gallery dialog[open])) { overflow: hidden; }
@media (max-width: 959px) {
  /* VitePress 锚点把标题放在 134px 处，手机的返回栏高 48px。 */
  #layouts { padding-top: 86px; scroll-margin-top: 48px; }
}
@media (max-width: 760px) {
  .gallery { padding-bottom: 20px; }
  .gallery h2 { font-size: clamp(23px, 6.3vw, 34px); }
  .gallery-tabs { padding: 4px; --gap: 2px; }
  .gallery-tabs button { font-size: 13px; padding: 8px 11px; }
  .gallery-tabs svg { display: none; }
  .gallery-caption { margin-block: 10px 20px; font-size: 13px; }
  .gallery-reel { --image-height: 46vw; --bar: 34px; width: 100%; }
  .gallery-reel.is-portrait { --image-height: min(104vw, 54svh, max(210px, 100svh - 360px)); }
  .gallery-panel { max-height: 100%; }
  .gallery-panel:not([data-position=center]) { display: none; }
  .previous { left: 2%; }
  .next { right: 2%; }
}
@media (prefers-reduced-motion: no-preference) {
  .gallery-tabs::before { transition: transform 320ms var(--ease-out); }
  .gallery-tabs button { transition: color 140ms, scale 150ms var(--ease-out); }
  .gallery-caption span { display: inline-block; animation: caption-in 240ms var(--ease-out); }
  @keyframes caption-in { from { opacity: 0; transform: translateY(5px); } }
  .gallery-panel { transition: transform 420ms var(--ease-out); }
  .gallery-panel::after { transition: opacity 220ms; }
  .window-label svg { transition: opacity 180ms, scale 180ms var(--ease-out); }
  .gallery-arrow, .close-viewer { transition: background-color 180ms, scale 150ms var(--ease-out); }
  .gallery-tabs button:active, .gallery-arrow:active, .close-viewer:active { scale: .93; }
  .gallery-panel:active .window-label svg { scale: .85; }
  @media (max-width: 760px) {
    .gallery-reel { transition: height 320ms var(--ease-out); }
    .gallery-panel[data-position=center] { animation: panel-in 240ms var(--ease-out); }
    @keyframes panel-in { from { opacity: 0; transform: translateX(-50%) scale(.97); } }
  }
  dialog, dialog::backdrop {
    opacity: 0;
    transition: opacity 180ms, scale 220ms var(--ease-out), display 220ms allow-discrete, overlay 220ms allow-discrete;
  }
  dialog { scale: .96; }
  dialog[open], dialog[open]::backdrop { opacity: 1; }
  dialog[open] { scale: 1; }
  @starting-style {
    dialog[open], dialog[open]::backdrop { opacity: 0; }
    dialog[open] { scale: .96; }
  }
}
</style>
