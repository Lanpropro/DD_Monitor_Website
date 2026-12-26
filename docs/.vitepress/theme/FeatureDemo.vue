<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { withBase } from 'vitepress'
import { TOUR_CHAPTERS, TOUR_DURATION, viewingTourFrame } from './viewing-tour.mjs'

// Preset cells mirror ddm/layouts.py: [row, column, rowSpan, columnSpan].
const even = (rows, cols) => Array.from({ length: rows * cols }, (_, i) => [Math.floor(i / cols), i % cols, 1, 1])
const presets = [
  { id: 'corner', name: '主画面 + 5 小', rows: 3, cols: 3, cells: [[0,0,2,2],[0,2,1,1],[1,2,1,1],[2,0,1,1],[2,1,1,1],[2,2,1,1]] },
  { id: '3x2', name: '六分', rows: 2, cols: 3, cells: even(2,3) },
  { id: '2x2', name: '四分', rows: 2, cols: 2, cells: even(2,2) },
  { id: '1x2', name: '左右两分', rows: 1, cols: 2, cells: even(1,2) },
  { id: '1x1', name: '单画面', rows: 1, cols: 1, cells: even(1,1) },
  { id: '3x3', name: '九分', rows: 3, cols: 3, cells: even(3,3) },
  { id: '4x4', name: '十六分', rows: 4, cols: 4, cells: even(4,4) },
  { id: 'main2', name: '主画面 + 2 小', rows: 2, cols: 3, cells: [[0,0,2,2],[0,2,1,1],[1,2,1,1]] }
]
// 修改下方 name 即可同步更新关注卡片、画面标签和操作提示；id 用于演示时间轴，请保持不变。
const cards = [
  { id: 'a', name: '羽啾chu2u', image: '01.webp' },
  { id: 'b', name: '雨纪_Ameki', image: '02.webp' },
  { id: 'c', name: '岁己SUI', image: '03.webp' },
  { id: 'd', name: '三理Mit3uri', image: '04.webp' },
  { id: 'e', name: '法里达', image: '05.webp' },
  { id: 'f', name: '不怜水Hisame', image: '06.webp' }
]
const presetId = ref('corner')
const preset = computed(() => presets.find(item => item.id === presetId.value))
const light = ref(false)
const pickerOpen = ref(false)
const slots = ref(Array.from({ length: 16 }, (_, i) => i < 6 ? cards[i % cards.length] : null))
const selected = ref(null)
const root = ref(null)
const dragged = ref(null)
const over = ref(-1)
const point = ref({ x: 0, y: 0 })
const landed = ref(-1)
const placement = ref(0)
const status = ref('把关注卡片拖入画面，或先选择卡片再点击画面。')
let cardStart = null
let pickerTrigger = null
const scenes = [
  { id: 'layout', title: '摆放直播', description: '选好布局，把主播拖进画面。', icon: 'M3 4h18v16H3zM14 4v16m0-8h7' },
  { id: 'ratio', title: '调整比例', description: '拖动分隔线，放大想看的那一路。', icon: 'M12 3v18M8 12H2l3-3m-3 3 3 3m11-3h6l-3-3m3 3-3 3' },
  { id: 'sound', title: '控制声音', description: '每路单独调音量，也能一键静音。', icon: 'M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4' }
]
const scene = ref('layout')
const sceneIndex = computed(() => scenes.findIndex(item => item.id === scene.value))
const chapter = computed(() => TOUR_CHAPTERS.find(item => item.id === scene.value))
const sceneDuration = computed(() => chapter.value.end - chapter.value.start)
const playbackTime = computed(() => chapter.value.start + tourTime.value)
const clock = time => `${Math.floor(time / 60000)}:${String(Math.floor(time / 1000) % 60).padStart(2, '0')}`
const manual = ref(false)
const held = ref(false)
const reduced = ref(false)
const tourTime = ref(0)
const tourFrame = ref(viewingTourFrame('layout', 0))
const ratio = ref(62)
const volumes = ref(Array(16).fill(40))
const muted = ref(Array(16).fill(false))
const cursor = ref({ x: 0, y: 0 })
let tourVisible = false, tourObserver, cursorObserver, motion, tourRaf = 0, previousTime = 0, resizing = false
const columns = computed(() => ['corner', 'main2'].includes(presetId.value)
  ? `${ratio.value / 2}fr ${ratio.value / 2}fr ${100 - ratio.value}fr`
  : `repeat(${preset.value.cols}, minmax(0, 1fr))`)
function cardStyle(card) {
  return { backgroundImage: `url(${withBase('/wall/' + card.image)})`, backgroundPosition: 'center' }
}
function stopTour() { cancelAnimationFrame(tourRaf); tourRaf = 0; previousTime = 0 }
function takeControl() {
  if (manual.value) return
  manual.value = true; held.value = false; stopTour()
  status.value = '拖动主播、调整分隔线，或试试独立音量。'
}
function togglePlayback() {
  if (reduced.value) return
  if (manual.value) return replayTour()
  held.value = !held.value
  syncTour()
}
// 手动操作只定位到对应章节，不用演示帧覆盖已摆好的画面和音量。
function manualChapter(id) {
  if (manual.value && scene.value !== id) {
    scene.value = id
    tourTime.value = 0
  }
}
function setRatio(value) {
  takeControl()
  manualChapter('ratio')
  ratio.value = Math.max(40, Math.min(82, Number(value)))
  status.value = `主画面宽度 ${Math.round(ratio.value)}%`
}
function setVolume(index, value) {
  manualChapter('sound')
  volumes.value[index] = Math.max(0, Math.min(100, Number(value)))
  status.value = `第 ${index + 1} 个画面音量 ${volumes.value[index]}%`
}
function toggleMute(index) {
  manualChapter('sound')
  muted.value[index] = !muted.value[index]
  status.value = `第 ${index + 1} 个画面已${muted.value[index] ? '静音' : '恢复声音'}。`
}
function resizeDown(event) { takeControl(); resizing = true; event.currentTarget.setPointerCapture?.(event.pointerId); resizeMove(event) }
function resizeMove(event) {
  if (!resizing) return
  const rect = root.value.querySelector('.mini-wall').getBoundingClientRect()
  setRatio((event.clientX - rect.left) / rect.width * 100)
}
function resizeUp(event) { resizing = false; event.currentTarget.releasePointerCapture?.(event.pointerId) }
function anchorPoint(name) {
  const surface = root.value?.querySelector('.software-miniature')
  if (!surface) return { x: 0, y: 0 }
  const box = surface.getBoundingClientRect()
  const selectors = { preset: '.mini-actions button', choice: '[data-tour-preset="corner"]',
    'mute-1': '[data-tour-mute="1"]' }
  const target = name.startsWith('card-') ? `[data-tour-card="${name.slice(5)}"]` : name.startsWith('slot-') ? `[data-mini-slot="${name.slice(5)}"]` : selectors[name]
  let rect = surface.querySelector(target || (name.startsWith('divider') ? '.mini-wall' : '[data-tour-volume="0"]'))?.getBoundingClientRect()
  if (!rect?.width) return { x: box.width * .5, y: box.height * .5 }
  let fraction = .5
  if (name.startsWith('divider')) fraction = name === 'divider-large' ? .78 : name === 'divider-small' ? .55 : .62
  if (name.startsWith('volume')) fraction = name === 'volume-low' ? .15 : .4
  return { x: rect.left - box.left + rect.width * fraction, y: rect.top - box.top + rect.height * .5 }
}
function positionCursor() {
  const frame = tourFrame.value
  const list = root.value?.querySelector('.mini-follow-list')
  if (list?.clientHeight) {
    const target = index => {
      const card = list.children[index]
      return card ? Math.max(0, card.offsetTop + card.offsetHeight - list.clientHeight) : 0
    }
    const index = frame.followIndex || 0, start = target(Math.max(0, index - 1))
    list.scrollTop = start + (target(index) - start) * (frame.followProgress || 0)
  }
  const from = anchorPoint(frame.from), to = anchorPoint(frame.to)
  cursor.value = { x: from.x + (to.x - from.x) * frame.progress, y: from.y + (to.y - from.y) * frame.progress }
}
function seekTour(time, reset = true) {
  tourTime.value = Math.max(0, Math.min(sceneDuration.value, Number(time)))
  const frame = viewingTourFrame(scene.value, tourTime.value)
  if (reset || frame.filled !== tourFrame.value.filled) {
    slots.value = Array.from({ length: 16 }, (_, i) => i < frame.filled ? cards[i] : null)
  }
  if (reset) {
    volumes.value.fill(40)
    muted.value.fill(false)
  }
  tourFrame.value = frame
  presetId.value = frame.preset
  pickerOpen.value = frame.picker
  ratio.value = frame.ratio
  volumes.value[0] = frame.volume
  muted.value[1] = frame.muted
  status.value = frame.caption
  nextTick(positionCursor)
}
function tickTour(now) {
  tourRaf = 0
  if (!tourVisible || manual.value || held.value || reduced.value || document.hidden) { previousTime = 0; return }
  const elapsed = previousTime ? Math.min(100, now - previousTime) : 0
  previousTime = now
  if (tourTime.value + elapsed >= sceneDuration.value) {
    scene.value = scenes[(sceneIndex.value + 1) % scenes.length].id
    seekTour(0)
  } else seekTour(tourTime.value + elapsed, false)
  tourRaf = requestAnimationFrame(tickTour)
}
function syncTour() {
  stopTour()
  if (tourVisible && !manual.value && !held.value && !reduced.value && !document.hidden) tourRaf = requestAnimationFrame(tickTour)
}
function resetInteraction() {
  cancelCard()
  pickerTrigger = null
  selected.value = null
  landed.value = -1
  resizing = false
  manual.value = reduced.value
}
function selectScene(id) {
  if (!scenes.some(item => item.id === id)) return
  resetInteraction()
  scene.value = id; held.value = false
  seekTour(reduced.value ? sceneDuration.value - 1500 : 0)
  syncTour()
}
function replayTour() { selectScene(scene.value) }
defineExpose({ selectScene })
function scrubTour(event) {
  stopTour(); resetInteraction(); held.value = true
  const time = Math.max(0, Math.min(TOUR_DURATION, Number(event.target.value)))
  scene.value = (TOUR_CHAPTERS.find(item => time < item.end) || TOUR_CHAPTERS.at(-1)).id
  seekTour(time - chapter.value.start)
}
function motionChanged() {
  reduced.value = motion.matches
  if (reduced.value && !manual.value) { takeControl(); seekTour(sceneDuration.value - 1500) }
  syncTour()
}
onMounted(() => {
  motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  motionChanged(); motion.addEventListener('change', motionChanged)
  if ('IntersectionObserver' in window) {
    tourObserver = new IntersectionObserver(entries => { tourVisible = entries[0].isIntersecting; syncTour() }, { threshold: .25 })
    tourObserver.observe(root.value)
  } else { manual.value = true; seekTour(sceneDuration.value - 1500) }
  if ('ResizeObserver' in window) {
    cursorObserver = new ResizeObserver(() => {
      if (held.value && !manual.value) positionCursor()
    })
    cursorObserver.observe(root.value.querySelector('.software-miniature'))
  }
  document.addEventListener('visibilitychange', syncTour)
})
onUnmounted(() => { stopTour(); tourObserver?.disconnect(); cursorObserver?.disconnect(); motion?.removeEventListener('change', motionChanged); document.removeEventListener('visibilitychange', syncTour) })
function cellStyle(cell, index) {
  if (presetId.value === 'corner') {
    // The bottom three regions keep independent widths, as in WallGrid._corner_rectangles.
    if (index === 0) return { left: 0, top: 0, width: `calc(${ratio.value}% - var(--mini-gap) / 2)`, height: 'calc(200% / 3 - var(--mini-gap) / 2)' }
    if (index < 3) return { left: `calc(${ratio.value}% + var(--mini-gap) / 2)`, top: index === 1 ? 0 : 'calc(100% / 3 + var(--mini-gap) / 4)', width: `calc(${100 - ratio.value}% - var(--mini-gap) / 2)`, height: 'calc(100% / 3 - var(--mini-gap) * 3 / 4)' }
    return { left: `calc(${(index - 3) * 100 / 3}% + var(--mini-gap) * ${(index - 3) / 3})`, top: 'calc(200% / 3 + var(--mini-gap) / 2)', width: 'calc(100% / 3 - var(--mini-gap) * 2 / 3)', height: 'calc(100% / 3 - var(--mini-gap) / 2)' }
  }
  return { gridArea: `${cell[0] + 1} / ${cell[1] + 1} / span ${cell[2]} / span ${cell[3]}` }
}
function openPicker(event) {
  manualChapter('layout')
  pickerTrigger = event.currentTarget
  cancelCard()
  pickerOpen.value = true
  nextTick(() => root.value?.querySelector('.preset-back')?.focus())
}
function closePicker() {
  if (!pickerOpen.value) return
  pickerOpen.value = false
  nextTick(() => pickerTrigger?.focus())
}
function selectCard(id) {
  manualChapter('layout')
  selected.value = id
  status.value = `已选择${cards.find(card => card.id === id).name}，点击目标画面放入。`
}
function placeCard(index, id = selected.value) {
  const card = cards.find(item => item.id === id)
  if (index < 0 || index >= preset.value.cells.length) return
  if (!card) {
    status.value = '先选左侧主播，再点击画面放入。'
    return
  }
  manualChapter('layout')
  slots.value[index] = card
  selected.value = null
  landed.value = index
  placement.value++
  status.value = `${card.name}已放入第 ${index + 1} 个画面。`
}
function clearSlot(index) {
  manualChapter('layout')
  slots.value[index] = null
  status.value = `第 ${index + 1} 个画面已清空。`
}
function cancelCard() { cardStart = null; dragged.value = null; over.value = -1 }
function changePreset(id) {
  if (!presets.some(item => item.id === id)) return
  cancelCard()
  presetId.value = id
  closePicker()
  status.value = `已切换为${preset.value.name}，已放入的卡片保留。`
}
function onCardDown(event, card) {
  if (event.pointerType === 'mouse' && event.button !== 0) return
  cardStart = { card, x: event.clientX, y: event.clientY }
  event.currentTarget.setPointerCapture?.(event.pointerId)
}
function onCardMove(event) {
  if (!cardStart) return
  if (!dragged.value && Math.hypot(event.clientX - cardStart.x, event.clientY - cardStart.y) < 6) return
  dragged.value = cardStart.card
  point.value = { x: event.clientX, y: event.clientY }
  const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-mini-slot]')
  over.value = target && root.value?.contains(target) ? Number(target.dataset.miniSlot) : -1
}
function onCardUp(event) {
  if (!cardStart) return
  if (dragged.value) { onCardMove(event); if (over.value >= 0) placeCard(over.value, dragged.value.id) }
  else selectCard(cardStart.card.id)
  cancelCard()
  event.currentTarget.releasePointerCapture?.(event.pointerId)
}
</script>

<template>
  <div ref="root" class="feature-demo" :data-scene="scene" :data-tour-time="Math.round(tourTime)" :data-manual="manual" @keydown.esc="cancelCard(); closePicker()">
    <div class="demo-selector" data-reveal>
      <p class="eyebrow">01 / 观看体验</p>
      <h2>把直播墙，<br />调成你的样子。</h2>
      <p v-if="!reduced" class="demo-tip">看光标演示，也可以亲手试试。</p>
      <div class="demo-scenes" role="group" aria-label="观看体验演示" :style="{ '--step': sceneIndex }">
        <button v-for="item in scenes" :key="item.id" class="demo-scene" :aria-pressed="scene === item.id"
          aria-controls="viewing-player" @click="selectScene(item.id)">
          <span class="scene-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="item.icon" /></svg></span>
          <span>{{ item.title }}<small>{{ item.description }}</small></span>
          <svg class="scene-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
        </button>
      </div>
      <a class="demo-more" :href="withBase('/software')">了解全部软件功能 <span aria-hidden="true">↗</span></a>
    </div>
    <div class="demo-preview" id="viewing-player" data-reveal data-reveal-delay="90">
      <div class="demo-toolbar">
        <strong title="可操作缩略预览"><img :src="withBase('/app-icon.png')" width="22" height="22" alt="" />DD 监控室 CE</strong>
        <button v-if="!reduced" class="demo-mode" @click="manual ? replayTour() : takeControl()">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="manual ? 'M6 4v16l13-8Z' : 'M4 3l16 8-7 2-3 7Z'" /></svg>
          {{ manual ? '观看演示' : '自己试试' }}
        </button>
        <button class="demo-replay" @click="replayTour">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5v5h5m-5 0a8 8 0 1 1 1 7" /></svg>{{ reduced ? '重置' : '重播' }}
        </button>
      </div>
      <div class="software-miniature" :class="{ 'is-light': light }" role="group" aria-label="软件外观缩略预览"
        @focusin="!manual && !held && togglePlayback()" @pointerdown.capture="takeControl" @click.capture="takeControl" @input.capture="takeControl">
        <aside v-show="!pickerOpen" class="mini-sidebar">
          <div class="mini-brand" aria-hidden="true"><img :src="withBase('/app-icon.png')" alt="" /><span>DD监控室CE<small>多窗口直播监控</small></span><span>«</span></div>
          <div class="mini-search" aria-hidden="true">搜索主播 / 房间号</div>
          <div class="mini-tools"><span aria-hidden="true">排序</span><button class="mini-theme" :aria-label="light ? '预览切换为深色' : '预览切换为浅色'" :aria-pressed="light" @click="light = !light"><span aria-hidden="true">◐</span></button><span aria-hidden="true">↻</span></div>
          <div class="mini-folder">关注 · {{ cards.length }}</div>
          <div class="mini-follow-list" aria-label="关注主播列表" @wheel.passive="takeControl">
          <button v-for="card in cards" :key="card.id" class="mini-follow" :data-tour-card="card.id" :class="{ 'is-selected': selected === card.id, 'is-dragging': dragged?.id === card.id }" :aria-label="'选择' + card.name" :aria-pressed="selected === card.id"
            @pointerdown="onCardDown($event, card)" @pointermove="onCardMove" @pointerup="onCardUp" @pointercancel="cancelCard" @click="$event.detail === 0 && selectCard(card.id)">
            <span class="mini-card-image" :style="cardStyle(card)"></span><span class="mini-card-info"><span class="mini-avatar" :style="cardStyle(card)"></span><span>{{ card.name }}<small>直播画面预览</small></span></span><span class="mini-live">直播中</span>
          </button>
          </div>
          <div class="mini-actions"><button :aria-expanded="pickerOpen" aria-controls="mini-layout-presets" @click="openPicker($event)">布局预设</button></div>
        </aside>
        <div v-show="!pickerOpen" class="mini-wall" :class="{ 'is-corner': presetId === 'corner' }" :style="{ gridTemplateColumns: columns, gridTemplateRows: `repeat(${preset.rows}, minmax(0, 1fr))` }">
          <div v-for="(cell, i) in preset.cells" :key="i" class="mini-tile" :class="{ 'is-over': over === i }" :style="cellStyle(cell, i)" :data-mini-slot="i">
            <button class="tile-target" :aria-label="`第 ${i + 1} 个画面，${slots[i]?.name || '空位'}${selected ? '，放入所选卡片' : ''}`" @click="placeCard(i)">
              <img v-if="slots[i]" :key="slots[i].id" class="mini-stream-image" :src="withBase('/wall/' + slots[i].image)" alt="" draggable="false" />
              <span class="mini-badge" aria-hidden="true"><b>{{ slots[i] ? '演示' : '空位' }}</b> · {{ slots[i]?.name || '画面 ' + (i + 1) }}</span>
              <span v-if="!slots[i]" class="mini-video-label" aria-hidden="true">拖入直播</span>
            </button>
            <button v-if="slots[i]" class="mini-clear" :aria-label="`清空第 ${i + 1} 个画面`" @click="clearSlot(i)">×</button>
            <div class="mini-controls"><span aria-hidden="true">Ⅱ</span><button :data-tour-mute="i" :aria-label="`${muted[i] ? '取消静音' : '静音'}第 ${i + 1} 个画面`" :aria-pressed="muted[i]" @click="toggleMute(i)"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 8h3l4-4v12l-4-4H3Z" /><path v-if="muted[i]" d="m13 7 5 6m0-6-5 6" /><path v-else d="M13 7q3 3 0 6m3-9q6 6 0 12" /></svg></button><input type="range" :data-tour-volume="i" :aria-label="`第 ${i + 1} 个画面音量`" min="0" max="100" :value="volumes[i]" :style="{ '--volume': volumes[i] + '%' }" @input="setVolume(i, $event.target.value)" /><span class="mini-volume">{{ muted[i] ? '静音' : volumes[i] }}</span><span aria-hidden="true">⛶</span></div>
            <span v-if="landed === i" :key="placement" class="drop-flash" aria-hidden="true" @animationend="landed = -1"></span>
          </div>
          <div v-if="['corner', 'main2'].includes(presetId)" class="mini-divider" role="separator" aria-label="主画面宽度" aria-orientation="vertical" tabindex="0" aria-valuemin="40" aria-valuemax="82" :aria-valuenow="Math.round(ratio)" :style="{ left: ratio + '%' }" @pointerdown.stop="resizeDown" @pointermove="resizeMove" @pointerup="resizeUp" @pointercancel="resizeUp" @keydown.left.prevent="setRatio(ratio - 2)" @keydown.right.prevent="setRatio(ratio + 2)"><span></span></div>
        </div>
        <section v-show="pickerOpen" id="mini-layout-presets" class="preset-picker" aria-label="布局预设页面">
          <div class="preset-header"><button class="preset-back" @click="closePicker">← 返回预览</button><h4>布局预设</h4><span>{{ preset.name }}</span></div>
          <div class="preset-grid" role="group" aria-label="布局预设选项"><button v-for="item in presets" :key="item.id" :data-tour-preset="item.id" :aria-pressed="presetId === item.id" @click="changePreset(item.id)">
            <svg viewBox="0 0 90 60" aria-hidden="true"><rect v-for="(cell, j) in item.cells" :key="j" :x="cell[1] * 90 / item.cols + 2" :y="cell[0] * 60 / item.rows + 2" :width="cell[3] * 90 / item.cols - 4" :height="cell[2] * 60 / item.rows - 4" rx="2" /></svg><span>{{ item.name }}</span>
          </button></div>
        </section>
        <div v-if="!manual && !reduced" class="demo-cursor" :class="{ 'is-pressed': tourFrame.pressed }" :style="{ transform: `translate3d(${cursor.x}px, ${cursor.y}px, 0)` }" aria-hidden="true">
          <div v-if="tourFrame.ghost" class="demo-card-ghost" :style="cardStyle(cards.find(card => card.id === tourFrame.ghost))"></div>
          <svg viewBox="0 0 28 36" width="25" height="32"><path d="M3 2v26l7-7 6 12 5-3-6-11h10Z" fill="white" stroke="#101820" stroke-width="2" stroke-linejoin="round" /></svg><i v-if="tourFrame.pressed"></i>
        </div>
      </div>
      <div class="tour-track" role="group" aria-label="观看体验分段时间轴">
        <div class="tour-playhead-clip" aria-hidden="true">
          <span v-for="item in TOUR_CHAPTERS" :key="item.id" class="tour-chapter" :style="{ flex: item.end - item.start }">
            <i :style="{ transform: 'scaleX(' + Math.min(1, Math.max(0, (playbackTime - item.start) / (item.end - item.start))) + ')' }"></i>
          </span>
        </div>
        <input class="tour-seek" type="range" aria-label="观看体验演示进度" min="0" :max="TOUR_DURATION" step="100"
          :aria-valuetext="scenes[sceneIndex].title + ' ' + clock(playbackTime)" :value="playbackTime" @input="scrubTour" />
      </div>
      <div class="tour-controls">
        <button v-if="!reduced" class="tour-play" :aria-label="manual ? '观看演示' : held ? '继续演示' : '暂停演示'" @click="togglePlayback">
          <svg viewBox="0 0 24 24" aria-hidden="true" :key="held || manual"><path :d="held || manual ? 'M7 4v16l13-8Z' : 'M5 5h5v14H5Zm9 0h5v14h-5Z'" /></svg>
        </button>
        <p class="demo-status" role="status"><span :key="manual ? scene : status">{{ status }}</span></p>
        <output aria-live="off">{{ clock(playbackTime) }} <span>/ {{ clock(TOUR_DURATION) }}</span></output>
      </div>
    </div>
    <Teleport to="body"><div v-if="dragged" class="card-ghost" aria-hidden="true" :style="{ left: point.x + 'px', top: point.y + 'px', ...cardStyle(dragged) }">{{ dragged.name }}</div></Teleport>
  </div>
</template>

<style scoped>
.feature-demo { display: grid; grid-template-columns: minmax(292px, .95fr) minmax(0, 2fr); gap: clamp(32px, 5vw, 86px); align-items: center; }
.demo-selector .eyebrow { margin-bottom: 14px; }
.demo-tip { margin-top: 14px; color: var(--vp-c-text-2); font-size: 14px; }
.demo-selector h2 { font-size: clamp(32px, 3.3vw, 48px); font-weight: 720; line-height: 1.3; letter-spacing: -.04em; }
.demo-scenes { margin-block: clamp(22px, 2.6vw, 42px) 24px; display: grid; grid-auto-rows: 1fr; position: relative; isolation: isolate; }
.demo-scenes::before {
  content: "";
  position: absolute;
  z-index: -1;
  inset: 0 0 auto;
  height: calc(100% / 3);
  transform: translateY(calc(var(--step) * 100%));
  border-radius: var(--card-radius);
  background: var(--vp-c-brand-soft);
}
.demo-scene { display: flex; align-items: center; gap: clamp(10px, 1vw, 16px); padding: clamp(12px, 1.2vw, 20px); color: var(--vp-c-text-1); font-size: 17px; font-weight: 650; text-align: left; border-radius: var(--card-radius); }
.demo-scene small { display: block; margin-top: 4px; color: var(--vp-c-text-2); font-size: clamp(12px, 1vw, 14px); line-height: 1.6; font-weight: 400; }
.demo-scene svg, .demo-toolbar svg { width: 21px; height: 21px; stroke: currentColor; fill: none; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.scene-icon { flex: none; display: grid; place-items: center; width: 42px; height: 42px; color: var(--vp-c-text-2); background: var(--vp-c-bg-elv); box-shadow: var(--card-shadow); border-radius: 13px; }
.demo-scene[aria-pressed=true] { color: var(--vp-c-brand-1); }
.demo-scene[aria-pressed=true] .scene-icon, .tour-play { color: var(--primary-text); background: var(--button-primary-bg); }
.demo-scene .scene-arrow { margin-left: auto; flex: none; width: 16px; opacity: 0; transform: translateX(-6px); }
.demo-scene[aria-pressed=true] .scene-arrow { opacity: 1; transform: none; }
.demo-more { display: inline-flex; gap: 8px; color: var(--vp-c-brand-1); font-size: 14px; font-weight: 550; }
.demo-preview {
  min-width: 0;
  padding: 0 14px 12px;
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  border-radius: 22px;
  box-shadow: var(--card-shadow), 0 16px 52px color-mix(in srgb, var(--vp-c-brand-1) 9%, transparent);
}
.demo-toolbar, .tour-controls { display: flex; align-items: center; gap: 12px; }
.demo-toolbar { height: 58px; white-space: nowrap; padding-inline: 3px; }
.demo-toolbar strong, .demo-toolbar button { display: inline-flex; align-items: center; gap: 6px; }
.demo-toolbar strong { margin-right: auto; font-size: 14px; font-weight: 600; }
.demo-toolbar button { height: 34px; border-radius: 10px; font-size: 13px; font-weight: 550; }
.demo-toolbar svg { width: 16px; height: 16px; }
.demo-mode { background: var(--vp-c-brand-soft); color: var(--vp-c-brand-1); padding: 0 12px; }
.demo-replay { color: var(--vp-c-text-2); padding: 0 5px; }
.software-miniature { --mini-bg: #222428; --mini-side: #1d2023; --mini-card: #303338; --mini-text: #f1f2f5; --mini-muted: #aeb6c1; --mini-border: #414851; --mini-overlay: #17202b; display: grid; grid-template-columns: 22% minmax(0,1fr); grid-template-rows: minmax(0,1fr); gap: 7px; padding: 7px; position: relative; aspect-ratio: 800 / 520; border-radius: 9px; background: var(--mini-bg); color: var(--mini-text); line-height: 1.35; }
.software-miniature.is-light { --mini-bg: #f4f6f9; --mini-side: #ebeef3; --mini-card: #fff; --mini-text: #202630; --mini-muted: #4a5565; --mini-border: #d7dde7; --mini-overlay: #f7f9fc; }
.mini-search { padding: 4px 5px; border-radius: 4px; background: var(--mini-card); color: var(--mini-muted); overflow: hidden; white-space: nowrap; }
.mini-sidebar { display: flex; flex-direction: column; gap: 5px; min-width: 0; min-height: 0; padding: 5px; border-radius: 5px; background: var(--mini-side); font-size: clamp(7px,.75vw,10px); }
.mini-brand { display: flex; align-items: center; gap: 4px; font-weight: 600; white-space: nowrap; }
.mini-brand > img { width: 17px; height: 17px; }
.mini-brand > span:last-child { margin-left: auto; color: var(--mini-muted); }
.mini-brand small { display: block; font-size: .7em; font-weight: 400; color: var(--mini-muted); }
.mini-tools { display: grid; grid-template-columns: 1fr 22px 22px; align-items: center; gap: 2px; color: var(--mini-muted); }
.mini-tools > span:last-child { text-align: center; }
.mini-theme { display: grid; place-items: center; width: 22px; height: 22px; padding: 0; border-radius: 50%; font-size: 15px; line-height: 1; color: var(--mini-text); background: var(--mini-card); }
.mini-folder { padding: 4px 2px; border-bottom: 1px solid var(--mini-border); }
.mini-follow-list { position: relative; flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 5px; scrollbar-width: thin; scrollbar-color: var(--mini-border) transparent; }
.mini-follow { flex: 0 0 clamp(68px, 7vw, 96px); position: relative; display: flex; flex-direction: column; justify-content: end; min-height: 0; padding: 4px; gap: 3px; border: 1px solid transparent; border-radius: 5px; background: var(--mini-card); color: var(--mini-text); touch-action: none; cursor: grab; user-select: none; text-align: left; }
.mini-card-image { position: absolute; inset: 0; border-radius: 4px; background-size: cover; opacity: .55; }
.mini-card-info { position: absolute; inset: 6px 4px auto; display: flex; align-items: center; gap: 4px; text-shadow: 0 1px 3px #000; color: #fff; }
.mini-card-info > span:last-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mini-card-info small { display: block; margin-top: 2px; font-size: .85em; opacity: .75; }
.mini-avatar { flex: 0 0 16px; height: 16px; border: 1px solid #fff7; border-radius: 50%; background-size: cover; }
.mini-live { position: absolute; right: 4px; bottom: 4px; padding: 1px 4px; border-radius: 3px; color: #28131b; background: #fb7299; font-size: .85em; }
.mini-follow { font-size: inherit; line-height: 1.35; }

.mini-follow.is-selected { border-color: #00a1d6; }
.mini-follow.is-dragging { opacity: .45; }
.mini-actions { margin-top: 3px; }
.mini-actions button { width: 100%; min-height: 24px; border-radius: 4px; background: var(--mini-card); font-size: inherit; }
.mini-wall { --mini-gap: 6px; position: relative; display: grid; gap: var(--mini-gap); min-width: 0; min-height: 0; }
.mini-wall.is-corner > .mini-tile { position: absolute; }
.mini-tile { position: relative; min-width: 0; min-height: 0; border-radius: 5px; background: #101114; border: 1px solid var(--mini-border); }
.tile-target { position: absolute; inset: 0; display: grid; place-items: center; width: 100%; height: 100%; border-radius: 4px; background: #000; overflow: hidden; }
.mini-stream-image { position: absolute; inset: 0 0 24px; display: block; width: 100%; height: calc(100% - 24px); object-fit: contain; pointer-events: none; }
.mini-badge { position: absolute; top: 4px; left: 4px; max-width: calc(100% - 8px); overflow: hidden; white-space: nowrap; padding: 2px 4px; border-radius: 3px; font-size: clamp(6px,.65vw,9px); background: var(--mini-overlay); color: var(--mini-text); }
.mini-badge b { color: #fb7299; }
.is-light .mini-badge b { color: #b93665; }
.mini-video-label { color: #78818b; font-size: clamp(7px,.8vw,11px); }
.mini-controls { position: absolute; inset: auto 0 0; display: flex; align-items: center; gap: 5px; min-height: 24px; padding: 3px 4px; background: var(--mini-side); color: var(--mini-muted); font-size: clamp(6px,.7vw,10px); border-radius: 0 0 4px 4px; }
.mini-controls button { display: grid; place-items: center; min-width: 18px; min-height: 18px; color: inherit; border-radius: 3px; }
.mini-controls button[aria-pressed=true] { color: #fb7299; background: #fb729919; }
.mini-controls svg { width: 12px; height: 12px; }
.mini-controls input { width: 100%; min-width: 0; flex: 1; height: 3px; border-radius: 2px; background: linear-gradient(to right, #00a1d6 var(--volume), #59616a var(--volume)); appearance: none; cursor: ew-resize; }
.mini-controls input::-webkit-slider-thumb { appearance: none; width: 7px; height: 7px; border-radius: 50%; background: #f0f3f5; }
.mini-controls input::-moz-range-thumb { width: 7px; height: 7px; border: 0; border-radius: 50%; background: #f0f3f5; }
.mini-volume { min-width: 18px; text-align: right; }
.mini-divider { position: absolute; top: 0; bottom: 0; width: 14px; transform: translateX(-50%); z-index: 3; cursor: col-resize; touch-action: none; display: grid; place-items: center; }
.mini-divider span { width: 3px; height: 36px; border-radius: 3px; background: #00b6e6; box-shadow: 0 0 0 3px #0b1529bb; }
.demo-cursor { position: absolute; top: 0; left: 0; z-index: 8; width: 25px; height: 32px; pointer-events: none; filter: drop-shadow(0 2px 3px #0008); }
.demo-cursor svg { position: relative; z-index: 1; }
.demo-cursor.is-pressed svg { transform: scale(.9); transform-origin: 3px 3px; }
.demo-cursor i { position: absolute; left: -9px; top: -9px; width: 24px; height: 24px; border: 2px solid #00c8ff; border-radius: 50%; background: #00c8ff30; }
.demo-card-ghost { position: absolute; left: -40px; top: -24px; width: 90px; height: 54px; border: 2px solid #00c8ff; border-radius: 5px; background-size: cover; opacity: .9; }
.tour-track { position: relative; height: 30px; display: grid; align-items: center; }
.tour-playhead-clip { display: flex; gap: 4px; margin: 0 5px; }
.tour-chapter { height: 5px; border-radius: 8px; overflow: hidden; background: var(--vp-c-divider); }
.tour-chapter i { display: block; height: 100%; transform-origin: left; background: var(--button-primary-bg); }
.tour-seek { position: absolute; width: 100%; height: 100%; margin: 0; appearance: none; background: transparent; cursor: pointer; }
.tour-seek::-webkit-slider-thumb { appearance: none; width: 12px; height: 12px; border-radius: 50%; background: var(--button-primary-bg); }
.tour-seek::-moz-range-thumb { border: 0; width: 12px; height: 12px; border-radius: 50%; background: var(--button-primary-bg); }
.tour-controls { min-height: 34px; padding-inline: 2px; }
.tour-play { display: grid; place-items: center; flex: none; width: 32px; height: 32px; border-radius: 50%; }
.tour-play svg { width: 16px; height: 16px; fill: currentColor; }
.demo-status { color: var(--vp-c-text-2); font-size: 13px; line-height: 1.6; }
.demo-status span { display: block; }
.tour-controls output { margin-left: auto; font-size: 13px; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
.tour-controls output span { color: var(--vp-c-text-2); font-weight: 400; }
.mini-clear { position: absolute; right: 2px; top: 2px; width: 16px; height: 16px; font-size: 12px; line-height: 16px; color: #fff; background: #101418c9; border-radius: 3px; }
.mini-tile.is-over { outline: 2px solid #00a1d6; outline-offset: 1px; }
.preset-picker { position: absolute; inset: 7px; overflow: auto; border-radius: 6px; padding: 12px; background: var(--mini-side); color: var(--mini-text); }
.preset-header { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; }
.preset-header h4 { font-size: 14px; font-weight: 600; }
.preset-header > span { margin-left: auto; font-size: 10px; color: var(--mini-muted); }
.preset-back { min-height: 32px; padding: 4px 8px; border: 1px solid var(--mini-border); border-radius: 5px; font-size: 11px; }
.preset-grid { display: grid; grid-template-columns: repeat(4,minmax(0,1fr)); gap: 6px; padding: 4px 10px 10px; }
.preset-grid button { min-width: 0; padding: 7px; border: 1px solid var(--mini-border); border-radius: 6px; font-size: 10px; }
.preset-grid button[aria-pressed=true] { border-color: var(--vp-c-brand-1); color: var(--vp-c-brand-1); }
.preset-grid svg { display: block; width: 100%; height: 44px; margin-bottom: 5px; fill: currentColor; opacity: .7; }
.card-ghost { position: fixed; z-index: 100; width: 120px; height: 76px; padding: 7px; display: flex; align-items: end; border: 1px solid #00a1d6; border-radius: 7px; background-size: cover; color: white; text-shadow: 0 1px 4px black; transform: translate(-50%,-50%) rotate(-3deg); box-shadow: 0 16px 40px #0005; pointer-events: none; }
.drop-flash { position: absolute; inset: -2px; border: 2px solid #00a1d6; border-radius: 6px; pointer-events: none; animation: drop-land 360ms var(--ease-out) both; }
@keyframes drop-land { from { opacity: 1; transform: scale(.96); } to { opacity: 0; transform: scale(1.04); } }
@media (hover:hover) and (pointer:fine) { .mini-follow:hover { border-color: #00a1d6; } .preset-grid button:hover { background: var(--mini-card); } }
@media (prefers-reduced-motion: no-preference) {
  .software-miniature, .mini-sidebar, .mini-controls { transition: background-color 180ms, color 180ms; }
  .demo-scenes::before { transition: transform 340ms var(--ease-out); }
  .demo-scene, .scene-icon, .scene-arrow, .demo-more span, .demo-toolbar button, .demo-replay svg,
  .tour-play, .mini-follow, .mini-theme span, .mini-actions button, .mini-controls button, .mini-clear,
  .mini-divider span, .preset-grid button, .preset-back, .demo-cursor svg {
    transition: transform 220ms var(--ease-out), color 160ms, background-color 180ms, border-color 160ms, opacity 180ms;
  }
  .demo-scene[aria-pressed=true] .scene-icon svg, .tour-play svg, .mini-controls button[aria-pressed=true] svg { animation: icon-in 300ms var(--ease-out); }
  .demo-status span, .preset-picker, .mini-wall, .mini-sidebar { animation: step-in 240ms var(--ease-out); }
  .mini-stream-image, .mini-video-label, .demo-card-ghost { animation: stream-in 260ms var(--ease-out); }
  .demo-cursor i { animation: press-in 300ms var(--ease-out); }
  .feature-demo[data-manual=false][data-scene=ratio] .mini-divider span,
  .feature-demo[data-manual=false][data-scene=sound] [data-tour-volume="0"],
  .feature-demo[data-manual=false][data-scene=layout] .mini-actions button { animation: show-control 900ms ease-out; }
  @keyframes show-control { 35% { box-shadow: 0 0 0 4px #00b6e65e, 0 0 16px #00b6e6ad; } }
  .mini-theme[aria-pressed=true] span { transform: rotate(180deg); }
  .mini-follow.is-selected, .mini-follow:active { transform: scale(.96); }
  .mini-divider:active span, .mini-divider:focus-visible span { transform: scale(1.4, 1.35); }
  @media (hover: hover) {
    .demo-scene:hover .scene-icon, .demo-toolbar button:hover, .tour-play:hover, .preset-grid button:hover { transform: translateY(-2px); }
    .demo-more:hover span { transform: translate(2px,-2px); }
    .demo-replay:hover svg { transform: rotate(-50deg); }
    .mini-divider:hover span { transform: scaleY(1.35); }
  }
  .demo-scene:active .scene-icon, .demo-toolbar button:active, .tour-play:active, .mini-clear:active,
  .mini-controls button:active, .mini-actions button:active, .preset-grid button:active, .preset-back:active { transform: scale(.94); }
  @keyframes step-in { from { opacity: 0; transform: translateY(6px); } }
  @keyframes icon-in { from { opacity: .45; transform: scale(.7); } }
  @keyframes press-in { from { transform: scale(.55); } }
  @keyframes stream-in { from { opacity: .35; transform: scale(.96); } }
}
@media (max-width: 900px) {
  .feature-demo { grid-template-columns: minmax(0, 1fr); gap: 18px; }
  .demo-selector { display: grid; grid-template-columns: 1fr auto; align-items: center; }
  .demo-selector .eyebrow { grid-area: 1 / 1; margin: 0; }
  .demo-more { grid-area: 1 / 2; font-size: 13px; }
  .demo-selector h2 { grid-column: 1 / -1; font-size: clamp(20px, 5.7vw, 36px); margin-block: 14px 20px; }
  .demo-selector br, .demo-tip, .demo-scene small, .demo-scene .scene-arrow { display: none; }
  .demo-scenes { margin: 0; grid-column: 1 / -1; grid-template-columns: repeat(3,minmax(0,1fr)); }
  .demo-scenes::before { width: calc(100% / 3); height: 100%; transform: translateX(calc(var(--step) * 100%)); border-radius: 12px; }
  .demo-scene { padding: 12px 0; justify-content: center; gap: 6px; font-size: 14px; }
  .demo-scenes .demo-scene .scene-icon { width: 18px; height: 18px; color: inherit; background: none; box-shadow: none; }
  .scene-icon svg { width: 18px; height: 18px; }
}
@media (max-width: 560px) {
  .demo-preview { padding: 0 8px 8px; border-radius: 16px; }
  .demo-toolbar { gap: 6px; height: 48px; padding: 0; }
  .demo-toolbar strong, .demo-toolbar button { font-size: 12px; gap: 4px; }
  .demo-toolbar img { width: 18px; height: 18px; }
  .demo-mode { padding-inline: 7px; }
  .demo-replay { padding: 0; }
  .tour-controls { min-height: 40px; gap: 8px; }
  .tour-controls output { font-size: 11px; }
  .demo-status { font-size: 12px; }
}
@media (max-width: 365px) {
  .demo-scene { font-size: 13px; gap: 4px; }
  .demo-toolbar strong img, .demo-replay svg { display: none; }
  .tour-controls { min-height: 42px; }
}
@media (max-width:480px) { .software-miniature { gap: 4px; padding: 4px; } .mini-wall { --mini-gap: 4px; } .mini-sidebar { padding: 3px; gap: 3px; } .mini-controls { gap: 3px; padding: 3px; } .mini-badge { top: 2px; left: 2px; padding: 1px 2px; } .mini-brand { font-size: 6px; } .mini-tools { grid-template-columns: 1fr 18px 14px; } .mini-theme { width:18px; height:18px; font-size:13px; } .preset-grid { grid-template-columns:repeat(2,minmax(0,1fr)); padding:0; } .preset-picker { inset:4px; padding:8px; } .preset-header { gap:6px; margin-bottom:8px; flex-wrap:wrap; } .preset-header > span { display:none; } }
@media (prefers-reduced-motion:reduce) { .drop-flash { display:none; animation:none; } .demo-cursor { display:none; } .card-ghost { transform:translate(-50%,-50%); } }
@media (max-width:480px) { .software-miniature { width:100%; min-width:0; min-height:220px; } }
@media (max-width:480px) { .mini-controls > span:first-child, .mini-controls > span:last-child { display:none; } .mini-controls { gap:2px; } .mini-controls button { min-width:14px; } .mini-volume { min-width:12px; } }
</style>
