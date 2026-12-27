<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { withBase } from 'vitepress'
import { MATCH_CHAPTERS, matchTourFrame } from './match-tour.mjs'
import PlatformPreview from './PlatformPreview.vue'

const props = defineProps({ plugin: { type: Object, required: true } })
const match = props.plugin.id === 'match_sync'
const recording = withBase('/videos/' + props.plugin.id.replaceAll('_', '-'))
const steps = [
  { title: '选择主画面', short: '主画面', text: '以比赛主画面作为其他直播的对照基准。', rect: [10,1,66,64] },
  { title: '偏移微调', short: '偏移', text: '对照下方两路画面，微调直播之间的时间差。', rect: [10,65,66,34] },
  { title: '混合声音', short: '声音', text: '分别调整每路直播的音量和静音状态。', rect: [22,84,10,14] },
  { title: '合并弹幕', short: '弹幕', text: '在右侧查看合并的弹幕，每条都带有来源标记。', rect: [76,1,23,98] }
]
const root = ref(null), video = ref(null), time = ref(0)
const annotated = ref(false), blocked = ref(false)
const showMap = computed(() => !match && annotated.value)
const frame = computed(() => matchTourFrame(time.value))
const active = computed(() => frame.value.active)
const focusedStep = computed(() => steps[active.value])
const hotspotStyle = rect => ({ left: rect[0] + '%', top: rect[1] + '%', width: rect[2] + '%', height: rect[3] + '%' })
function readTime(event) {
  if (match && !disposed) time.value = event.currentTarget.currentTime * 1000
}
function seek(index) {
  video.value.currentTime = MATCH_CHAPTERS[index] / 1000
}
function toggleAnnotations() {
  annotated.value = !annotated.value
  if (!match) sync()
}

let observer, motion, visible = false, disposed = false, userPaused = false
const canAutoplay = () => !disposed && visible && !document.hidden && !showMap.value && !motion.matches
function onPause() {
  if (canAutoplay()) userPaused = true
}
function onPlay() {
  userPaused = false
  blocked.value = false
}
async function sync() {
  const player = video.value
  if (!player) return
  if (!canAutoplay()) { player.pause(); return }
  if (userPaused || !player.paused) return
  try {
    await player.play()
    if (!canAutoplay()) player.pause()
  } catch (error) {
    if (error.name !== 'AbortError' && canAutoplay()) blocked.value = true
  }
}
onMounted(() => {
  video.value.muted = true
  motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  motion.addEventListener('change', sync)
  document.addEventListener('visibilitychange', sync)
  if (typeof IntersectionObserver === 'function') {
    observer = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= .2
      sync()
    }, { threshold: .2 })
    observer.observe(root.value)
  } else { visible = true; sync() }
})
onBeforeUnmount(() => {
  disposed = true
  video.value.pause()
  observer?.disconnect()
  motion.removeEventListener('change', sync)
  document.removeEventListener('visibilitychange', sync)
})
</script>

<template>
  <div ref="root" class="plugin-recording">
    <div v-show="!showMap" class="recording-capture">
      <video ref="video" :src="recording + '-recording.mp4'" :poster="recording + '-poster.webp'"
        controls muted loop playsinline preload="none" :aria-label="plugin.name + '演示录屏'"
        @play="onPlay" @pause="onPause" @timeupdate="readTime" @seeking="readTime" />
      <div v-if="match && annotated" class="match-spotlight" :style="hotspotStyle(focusedStep.rect)" aria-hidden="true" />
    </div>
    <PlatformPreview v-if="showMap" :plugin="plugin" />
    <div class="recording-tools">
      <div v-if="match" class="chapters" role="group" aria-label="二路演示进度">
        <button v-for="(step, i) in steps" :key="step.title" type="button" :aria-label="step.title"
          :aria-current="active === i ? 'step' : undefined" @click="seek(i)">
          <span>{{ step.title }}</span><span class="short-title">{{ step.short }}</span>
          <i v-if="active === i" :style="{ transform: 'scaleX(' + frame.progress + ')' }" aria-hidden="true" />
        </button>
      </div>
      <span v-else>{{ showMap ? '画面标注' : '录屏演示' }}</span>
      <button type="button" class="annotation-toggle" :aria-pressed="annotated" @click="toggleAnnotations">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/><circle cx="12" cy="12" r="4"/></svg>
        {{ match ? '同步标注' : showMap ? '返回录屏' : '查看画面标注' }}
      </button>
    </div>
    <p v-if="match && annotated" class="recording-note">{{ focusedStep.text }}</p>
    <p v-if="blocked && !showMap" class="recording-note">请点击画面中的播放按钮观看演示。</p>
  </div>
</template>

<style scoped>
.plugin-recording { container-type: inline-size; color: var(--vp-c-text-2); font-size: 13px; }
.recording-capture { position: relative; aspect-ratio: 16/9; overflow: hidden; border-radius: 15px; background: #151a21; box-shadow: 0 12px 32px #12376521; }
.recording-capture video { display: block; width: 100%; height: 100%; object-fit: contain; }
.match-spotlight { position: absolute; pointer-events: none; border: 2px solid #62ccff; border-radius: 5px; box-shadow: 0 0 0 2000px #050a1255; }
.recording-tools, .chapters, .annotation-toggle { display: flex; align-items: center; }
.recording-tools { justify-content: space-between; flex-wrap: wrap; gap: 4px 12px; margin-top: var(--recording-tools-gap); }
.chapters { gap: clamp(8px, 3cqw, 24px); }
.short-title { display: none; }
.recording-tools button { position: relative; min-height: var(--recording-tools-height); font-size: inherit; white-space: nowrap; }
.recording-tools button:is(:hover, [aria-current], [aria-pressed=true]) { color: var(--vp-c-brand-1); }
.chapters i { position: absolute; bottom: 0; left: 0; width: 100%; height: 2px; transform-origin: left; background: currentColor; }
.annotation-toggle { gap: 6px; margin-left: auto; }
.annotation-toggle svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; }
.recording-note { padding-top: 6px; line-height: 1.6; }
@container (max-width: 440px) {
  .recording-tools { font-size: 12px; }
  .chapters { flex: auto; justify-content: space-between; }
}
@container (max-width: 330px) {
  .chapters span:first-child { display: none; }
  .short-title { display: inline; }
}
@media (prefers-reduced-motion: no-preference) {
  .recording-tools button { transition: color .2s; }
  .match-spotlight { transition: top .25s var(--ease-out), left .25s var(--ease-out), width .25s var(--ease-out), height .25s var(--ease-out); }
}
</style>
