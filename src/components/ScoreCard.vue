<template>
  <section ref="cardEl" class="card" :class="{ 'guitar-card': hasGuitar, expanded }">
    <div class="card-head">
      <div
        class="title-wrap"
        role="button"
        tabindex="0"
        :aria-expanded="expanded"
        @click="toggleExpanded"
        @keydown.enter.prevent="toggleExpanded"
        @keydown.space.prevent="toggleExpanded"
      >
        <span class="chevron" :class="{ open: expanded }" aria-hidden="true">▸</span>
        <div class="title-text">
          <h2 class="card-title">
            <HighlightText class="title-name" :text="song.title" :tokens="searchTokens" :title-chars="titleChars" />
            <HighlightText v-if="song.credit" class="title-credit" :text="song.credit" :tokens="searchTokens" />
          </h2>
          <p v-if="song.subtitle" class="card-sub">
            <HighlightText :text="song.subtitle" :tokens="searchTokens" />
          </p>
        </div>
      </div>
      <button
        class="notation-btn"
        :class="{ active: alternateActive }"
        type="button"
        :aria-pressed="alternateActive"
        :title="notationToggleTitle"
        @click="onToggleNotation"
      >
        {{ notationToggleLabel }}
      </button>
      <button class="practice-btn" type="button" @click="emit('practice', song)">节奏练习</button>
      <button class="play" :class="{ playing: isPlaying }" type="button" @click="togglePlay">
        {{ isPlaying ? '■ 停止' : '▶ 播放' }}
      </button>
    </div>

    <div class="meta">
      <span class="pill bpm">{{ song.bpm }} BPM</span>
      <span class="pill" :class="`d${song.difficulty}`">{{ DIFF_LABEL[song.difficulty] || '进阶' }}</span>
      <span v-for="tag in song.tags" :key="tag" class="pill">
        <HighlightText :text="tag" :tokens="searchTokens" />
      </span>
      <button
        class="my-pill fav"
        :class="{ on: favorite }"
        type="button"
        :aria-pressed="favorite"
        :title="favorite ? '取消收藏' : '收藏到我的谱本'"
        @click="toggleFavorite(song.id)"
      >
        {{ favorite ? '♥ 已收藏' : '♡ 收藏' }}
      </button>
      <button
        class="my-pill learned"
        :class="{ on: learned }"
        type="button"
        :aria-pressed="learned"
        :title="learned ? '取消已学会标记' : '标记为已学会'"
        @click="toggleLearned(song.id)"
      >
        {{ learned ? '✓ 已学会' : '标记已学会' }}
      </button>
      <button
        class="toggle-hint"
        type="button"
        :aria-expanded="expanded"
        @click="toggleExpanded"
      >
        {{ expanded ? '收起谱面 ▴' : '展开谱面 ▾' }}
      </button>
    </div>

    <div v-if="expanded" class="card-body">
      <div v-if="hasGuitar" class="gtr-hint">{{ guitarHint }}</div>
      <div v-if="song.notes" class="notes">注：{{ song.notes }}</div>

      <div class="speed-bar">
        <div class="speed-head">
          <span class="speed-title"><span class="speed-note" aria-hidden="true">♪</span>播放倍速</span>
          <span class="speed-pill" :class="{ slow: speedValue < 1, fast: speedValue > 1 }">{{ speedText }}</span>
          <span class="speed-tip">{{ speedTip }}</span>
        </div>
        <div class="speed-slider-wrap" :style="{ '--pct': speedPercent + '%' }">
          <input
            v-model.number="playbackSpeed"
            class="speed-slider"
            type="range"
            :min="PLAYBACK_SPEED_MIN"
            :max="PLAYBACK_SPEED_MAX"
            :step="PLAYBACK_SPEED_STEP"
            aria-label="播放倍速"
            :aria-valuetext="speedText"
          />
          <div class="speed-ticks" aria-hidden="true">
            <span>0.5x</span>
            <span>1x</span>
            <span>1.5x</span>
            <span>2x</span>
          </div>
        </div>
      </div>

      <div
        class="sheet-wrap"
        @click="onSheetClick"
        @keydown.enter.prevent="onSheetClick"
        @keydown.space.prevent="onSheetClick"
      >
        <SheetGrid :rows="song.rows" :instrument="song.instrument" :notation="sheetNotation" />
      </div>
    </div>

  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import type { Song } from '../types/song'
import { parseSheetData } from '../lib/sheet'
import {
  CHORD_FREQ,
  DIFF_LABEL,
  GUITAR_CHORDS,
  NOTE_FREQ,
  type NoteKey,
} from '../lib/constants'
import {
  ensureAudio,
  playChord,
  playChordAt,
  playTickAt,
  playTone,
  playToneAt,
  preloadAudioSamples,
  registerStopHook,
  stopAll,
} from '../lib/audio'
import { metroOn } from '../composables/useMetronome'
import {
  PLAYBACK_SPEED_MAX,
  PLAYBACK_SPEED_MIN,
  PLAYBACK_SPEED_STEP,
  guitarNotation,
  notation,
  playbackSpeed,
  toggleGuitarNotation,
  toggleNotation,
} from '../composables/usePrefs'
import { profile, toggleFavorite, toggleLearned } from '../composables/useProfile'
import { titlePinyin } from '../lib/search'
import type { Notation } from '../lib/sheet'
import HighlightText from './HighlightText.vue'
import SheetGrid from './SheetGrid.vue'

const props = withDefaults(defineProps<{ song: Song; searchTokens?: string[] }>(), {
  searchTokens: () => [],
})
const emit = defineEmits<{ (e: 'practice', song: Song): void }>()
const cardEl = ref<HTMLElement | null>(null)
const isPlaying = ref(false)
const expanded = ref(false)
let rafId = 0
let playToken = 0
let playStartAt = 0
let playStartBeat = 0
let playBeatSec = 0
let playTotalBeats = 0
let speedRestartTimer = 0
let alive = true

const hasGuitar = computed(() => props.song.instrument === 'guitar')
const titleChars = computed(() => titlePinyin(props.song.id))
const favorite = computed(() => profile.value.favorites.includes(props.song.id))
const learned = computed(() => profile.value.learned.includes(props.song.id))

const speedValue = computed(() => Number(playbackSpeed.value.toFixed(2)))
const speedText = computed(() => `${speedValue.value}x`)
const speedPercent = computed(
  () =>
    ((speedValue.value - PLAYBACK_SPEED_MIN) / (PLAYBACK_SPEED_MAX - PLAYBACK_SPEED_MIN)) * 100,
)
const chordFirst = computed(() => guitarNotation.value === 'chord')
const sheetNotation = computed<Notation>(() => {
  if (hasGuitar.value) return chordFirst.value ? 'digit' : 'letter'
  return notation.value
})
const alternateActive = computed(() => (hasGuitar.value ? chordFirst.value : notation.value === 'digit'))
const notationToggleLabel = computed(() => {
  if (hasGuitar.value) return chordFirst.value ? '切换按键' : '切换和弦'
  return notation.value === 'digit' ? '切换ABC' : '切换123'
})
const notationToggleTitle = computed(() => {
  if (hasGuitar.value) {
    return chordFirst.value
      ? '切换回按键显示 A S D F J K L'
      : '切换为和弦名称显示 C Dm Em F G Am G7'
  }
  return notation.value === 'digit'
    ? '切换回字母键位 A S D F J K L'
    : '切换为数字键位 1–7'
})
const guitarHint = computed(() => {
  const order = chordFirst.value
    ? '谱面大字为和弦名称，小字为对应按键'
    : '谱面大字为按键，小字为对应和弦'
  return `吉他伴奏谱（非竖笛旋律）：按键对应和弦 A=C · S=Dm · D=Em · F=F · J=G · K=Am · L=G7；${order}。`
})

function onToggleNotation(): void {
  if (hasGuitar.value) toggleGuitarNotation()
  else toggleNotation()
}

const speedTip = computed(() => {
  const value = speedValue.value
  if (value < 0.75) return '慢慢吹'
  if (value < 1) return '慢速跟练'
  if (value === 1) return '原速'
  if (value <= 1.5) return '轻快一点'
  return '加速飞起'
})

function toggleExpanded(): void {
  if (expanded.value) {
    if (isPlaying.value) stopAll()
    expanded.value = false
  } else {
    expanded.value = true
  }
}

function isNoteKey(ch: string): ch is NoteKey {
  return ch in NOTE_FREQ
}

function stopPlayback(): void {
  if (isPlaying.value) stopAll()
  cleanup()
}

function cleanup(): void {
  playToken += 1
  if (rafId) {
    cancelAnimationFrame(rafId)
    rafId = 0
  }
  isPlaying.value = false
  const el = cardEl.value
  if (el) {
    el.querySelectorAll('.unit.active').forEach((node) => node.classList.remove('active'))
    el.querySelectorAll('.beat.playing-beat').forEach((node) => node.classList.remove('playing-beat'))
  }
}

interface UnitMeta {
  node: HTMLElement
  beat: HTMLElement | null
  start: number
  dur: number
  active: boolean
}

/** 从指定拍数开始播放（换倍速时从当前拍数续播） */
async function startPlayback(fromBeat = 0): Promise<void> {
  stopAll()
  if (!expanded.value) {
    expanded.value = true
    await nextTick()
  }
  if (!hasGuitar.value) await preloadAudioSamples()
  if (!alive) return
  const audio = ensureAudio()
  const { events, totalBeats } = parseSheetData(props.song.rows)
  const beatSec = 60 / (props.song.bpm || 100) / speedValue.value
  const startBeat = Math.min(Math.max(0, fromBeat), totalBeats)
  const startDelay = 0.12
  // 全部音符与节拍器都以 AudioContext 时钟的绝对时间为基准调度，避免音画漂移
  const startAt = audio.currentTime + startDelay
  const token = ++playToken
  isPlaying.value = true
  playStartAt = startAt
  playStartBeat = startBeat
  playBeatSec = beatSec
  playTotalBeats = totalBeats

  events.forEach((ev) => {
    const evEnd = ev.start + ev.dur
    if (evEnd <= startBeat + 1e-6) return
    const at = startBeat <= ev.start + 1e-6 ? startAt + (ev.start - startBeat) * beatSec : startAt
    const durBeats = ev.start >= startBeat - 1e-6 ? ev.dur : evEnd - startBeat
    const durMs = durBeats * beatSec * 1000 * 0.94
    if (hasGuitar.value) {
      const freq = CHORD_FREQ[GUITAR_CHORDS[ev.note as NoteKey]]
      if (freq) playChordAt(freq, durMs, at, 0.24)
    } else {
      const freq = NOTE_FREQ[ev.note as NoteKey]
      if (freq) playToneAt(freq, durMs, at, 0.3)
    }
  })

  registerStopHook(cleanup)

  const el = cardEl.value
  const unitMeta: UnitMeta[] = el
    ? Array.from(el.querySelectorAll<HTMLElement>('.unit')).map((node) => ({
        node,
        beat: node.parentElement?.parentElement ?? null,
        start: Number(node.dataset.start),
        dur: Number(node.dataset.dur),
        active: false,
      }))
    : []
  const beatEls = el ? Array.from(el.querySelectorAll<HTMLElement>('.beat')) : []
  const tickBeatCount = Math.ceil(totalBeats - 1e-6)
  let nextTickBeat = Math.max(0, Math.ceil(startBeat - 1e-6))
  const lookaheadSec = 0.14
  const remainingSec = (totalBeats - startBeat) * beatSec

  const frame = (): void => {
    if (token !== playToken) return
    const elapsed = audio.currentTime - startAt
    if (elapsed > remainingSec + 0.42) {
      stopAll()
      return
    }
    const beatNow = startBeat + elapsed / beatSec

    // 节拍器前向调度：只把即将到来的拍子按音频时钟精确排入队列
    while (
      nextTickBeat < tickBeatCount &&
      startAt + (nextTickBeat - startBeat) * beatSec <= audio.currentTime + lookaheadSec
    ) {
      if (metroOn.value) {
        const tickAt = startAt + (nextTickBeat - startBeat) * beatSec
        playTickAt(tickAt, nextTickBeat % 4 === 0 ? 0.009 : 0.005)
      }
      nextTickBeat += 1
    }

    const playingBeats = new Set<HTMLElement>()
    for (const unit of unitMeta) {
      const active = elapsed >= 0 && beatNow >= unit.start && beatNow < unit.start + unit.dur + 1e-6
      if (active !== unit.active) {
        unit.active = active
        unit.node.classList.toggle('active', active)
      }
      if (active && unit.beat) playingBeats.add(unit.beat)
    }
    for (const beat of beatEls) {
      beat.classList.toggle('playing-beat', playingBeats.has(beat))
    }
    rafId = requestAnimationFrame(frame)
  }
  rafId = requestAnimationFrame(frame)
}

async function togglePlay(): Promise<void> {
  if (isPlaying.value) {
    stopAll()
    return
  }
  await startPlayback(0)
}

// 播放中拖动倍速滑块：等拖动停下后从当前拍数按新倍速续播，避免连续重排
watch(playbackSpeed, () => {
  if (!isPlaying.value || !alive) return
  if (speedRestartTimer) window.clearTimeout(speedRestartTimer)
  speedRestartTimer = window.setTimeout(() => {
    speedRestartTimer = 0
    if (!isPlaying.value || !alive) return
    const audio = ensureAudio()
    const elapsed = audio.currentTime - playStartAt
    const currentBeat = playStartBeat + Math.max(0, elapsed) / playBeatSec
    const total = playTotalBeats
    stopAll()
    if (currentBeat < total - 0.01) void startPlayback(currentBeat)
  }, 140)
})

function onSheetClick(event: Event): void {
  const target = (event.target as HTMLElement).closest<HTMLElement>('[data-key]')
  if (!target) return
  const key = target.dataset.key
  if (!key || !isNoteKey(key)) return
  ensureAudio()
  if (hasGuitar.value) {
    playChord(CHORD_FREQ[GUITAR_CHORDS[key]], 480, 0, 0.22)
  } else {
    playTone(NOTE_FREQ[key], 280, 0, 0.3)
  }
}

onBeforeUnmount(() => {
  alive = false
  if (speedRestartTimer) window.clearTimeout(speedRestartTimer)
  stopPlayback()
})
</script>

<style scoped>
.card {
  position: relative;
  content-visibility: auto;
  contain-intrinsic-size: auto 150px;
  background: #fffdf7;
  border: 2px solid #f3e6d2;
  border-radius: 24px;
  padding: 22px 24px 16px;
  margin-bottom: 20px;
  box-shadow: 0 6px 0 rgba(206, 176, 132, 0.2), 0 14px 24px rgba(120, 96, 60, 0.06);
  transition: border-color 0.2s;
}
.card:hover {
  border-color: #ebd8b9;
}
.card::before {
  content: '';
  position: absolute;
  top: -8px;
  left: 34px;
  width: 62px;
  height: 18px;
  border-radius: 5px;
  background: var(--hero-c, #ffd66b);
  opacity: 0.9;
  transform: rotate(-3deg);
  box-shadow: 0 1px 2px rgba(120, 96, 60, 0.14);
  pointer-events: none;
}
.card.guitar-card::before {
  background: #ffd0b8;
}
.card-head {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  flex-wrap: wrap;
}
.title-wrap {
  flex: 1;
  min-width: 200px;
  display: flex;
  align-items: flex-start;
  gap: 8px;
  cursor: pointer;
  user-select: none;
  -webkit-user-select: none;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  outline: none;
  border-radius: 12px;
}
.title-wrap:hover .card-title {
  color: var(--accent);
}
.title-wrap:focus-visible {
  box-shadow: 0 0 0 3px var(--accent-soft);
}
.chevron {
  flex: none;
  margin-top: 6px;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--accent-soft);
  color: var(--accent);
  font-size: 13px;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.22s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.chevron.open {
  transform: rotate(90deg);
}
.title-text {
  min-width: 0;
}
.card-title {
  font-family: var(--font-cute);
  font-weight: 400;
  font-size: clamp(21px, 2.2vw, 27px);
  margin: 0;
  letter-spacing: 0.8px;
  line-height: 1.3;
  color: #4b4037;
  transition: color 0.15s;
}
.title-name {
  vertical-align: middle;
}
.title-credit {
  display: inline-block;
  margin-left: 8px;
  padding: 1px 9px 2px;
  border-radius: 999px;
  background: #f7efe2;
  color: #6f6252;
  font-family: var(--font-body);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0;
  line-height: 1.55;
  vertical-align: middle;
  white-space: nowrap;
}
.card-sub {
  font-size: 12.5px;
  color: var(--muted);
  margin: 2px 0 0;
}
.notation-btn {
  padding: 8px 15px;
  border-radius: 999px;
  border: 2px solid var(--gold);
  background: #fffdf7;
  color: #9a6a14;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  box-shadow: 0 3px 0 #fdf1cf;
  transition: background 0.15s, transform 0.15s, color 0.15s;
}
.notation-btn:hover {
  background: #fff6dc;
  transform: translateY(-1px);
}
.notation-btn:active {
  transform: translateY(1px);
  box-shadow: none;
}
.notation-btn.active {
  background: var(--gold);
  border-color: var(--gold);
  color: #fff;
  box-shadow: 0 3px 0 #b87c20;
}
.practice-btn {
  padding: 8px 15px;
  border-radius: 999px;
  border: 2px solid var(--accent);
  background: #fffdf7;
  color: var(--accent-dark);
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  box-shadow: 0 3px 0 var(--accent-soft);
  transition: background 0.15s, transform 0.15s;
}
.practice-btn:hover {
  background: var(--accent-soft);
  transform: translateY(-1px);
}
.practice-btn:active {
  transform: translateY(1px);
  box-shadow: none;
}
.play {
  padding: 8px 18px;
  border-radius: 999px;
  border: 2px solid var(--accent);
  background: var(--accent);
  color: #fff;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  box-shadow: 0 3px 0 rgba(0, 0, 0, 0.16);
  transition: transform 0.15s, filter 0.15s, box-shadow 0.15s;
}
.play:hover {
  filter: brightness(1.05);
  transform: translateY(-1px);
}
.play:active {
  transform: translateY(1px);
  box-shadow: 0 1px 0 rgba(0, 0, 0, 0.16);
}
.play.playing {
  background: var(--gold);
  border-color: var(--gold);
}
.meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  margin: 9px 0 4px;
}
.pill {
  font-size: 11px;
  font-weight: 600;
  padding: 3px 10px;
  border-radius: 999px;
  background: #f7efe2;
  color: #6f6252;
  white-space: nowrap;
}
.pill.d1 {
  background: var(--accent-soft);
  color: var(--accent-dark);
}
.pill.d2 {
  background: #e8f3fc;
  color: #3d7eae;
}
.pill.d3 {
  background: #ffe9df;
  color: #c45a3a;
}
.pill.bpm {
  background: #fff2c9;
  color: #a47616;
}
.my-pill {
  font-size: 11px;
  font-weight: 700;
  padding: 3px 10px;
  border-radius: 999px;
  border: 1.5px solid #eadcc6;
  background: #fffdf7;
  color: #776957;
  white-space: nowrap;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition: background 0.15s, border-color 0.15s, color 0.15s, transform 0.15s;
}
.my-pill:hover {
  border-color: #d9c6a8;
  transform: translateY(-1px);
}
.my-pill:active {
  transform: translateY(1px);
}
.my-pill.fav.on {
  background: #ffe9e4;
  border-color: #f3b3a6;
  color: #c4573f;
}
.my-pill.learned.on {
  background: var(--accent-soft);
  border-color: #b8ddcb;
  color: var(--accent-dark);
}
.toggle-hint {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 12px;
  border-radius: 999px;
  border: 2px dashed #d9c8aa;
  background: #fffdf7;
  color: var(--accent-dark);
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.3px;
  cursor: pointer;
  white-space: nowrap;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition: background 0.15s, border-color 0.15s, transform 0.15s;
}
.toggle-hint:hover {
  background: var(--accent-soft);
  border-color: var(--accent);
  transform: translateY(-1px);
}
.toggle-hint:active {
  transform: translateY(1px);
}
.speed-bar {
  position: relative;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 16px;
  max-width: 780px;
  margin: 10px auto 2px;
  padding: 8px 14px 7px;
  border-radius: 18px;
  border: 2px dashed #ecd9b8;
  background:
    radial-gradient(circle at 8% 20%, rgba(255, 214, 107, 0.24) 0 16px, transparent 17px),
    radial-gradient(circle at 94% 82%, rgba(159, 224, 196, 0.28) 0 20px, transparent 21px),
    linear-gradient(135deg, #fff8eb 0%, #fffaf2 55%, #eefaf3 100%);
}
.speed-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
}
.speed-title {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12.5px;
  font-weight: 800;
  color: #7a5a2a;
  white-space: nowrap;
  letter-spacing: 0.3px;
}
.speed-note {
  font-family: 'Baloo 2', var(--font-body);
  font-size: 17px;
  line-height: 1;
  color: #e9a23b;
  transform: rotate(-8deg);
}
.speed-pill {
  min-width: 46px;
  padding: 1px 9px 2px;
  border-radius: 999px;
  text-align: center;
  font-family: 'Baloo 2', var(--font-body);
  font-size: 14.5px;
  font-weight: 700;
  line-height: 1.45;
  background: var(--accent-soft);
  color: var(--accent-dark);
  white-space: nowrap;
  box-shadow: 0 2px 0 rgba(196, 164, 118, 0.16);
  transition: background 0.15s, color 0.15s;
}
.speed-pill.slow {
  background: #e8f3fc;
  color: #3d7eae;
}
.speed-pill.fast {
  background: #ffe9df;
  color: #c45a3a;
}
.speed-tip {
  padding: 1px 9px;
  border-radius: 999px;
  background: #fffdf7;
  border: 1.5px solid #f1e3cd;
  color: #8b7a62;
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
}
.speed-slider-wrap {
  flex: 1 1 220px;
  min-width: 170px;
}
.speed-slider {
  -webkit-appearance: none;
  appearance: none;
  display: block;
  width: 100%;
  height: 26px;
  margin: 0;
  padding: 0;
  background: transparent;
  cursor: pointer;
  touch-action: manipulation;
}
.speed-slider:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 3px;
  border-radius: 999px;
}
.speed-slider::-webkit-slider-runnable-track {
  height: 14px;
  border-radius: 999px;
  border: 2px solid #fff;
  background: linear-gradient(90deg, #9fe0c4 0%, #ffd2a6 var(--pct), #f7ead7 var(--pct), #f7ead7 100%);
  box-shadow: inset 0 1px 2px rgba(120, 96, 60, 0.12), 0 2px 0 rgba(206, 176, 132, 0.22);
}
.speed-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 26px;
  height: 26px;
  margin-top: -8px;
  border-radius: 50%;
  border: 2.5px solid #ffb552;
  background: #fffdf7
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='%23ffb552' d='M12 1.5l3.1 6.8 7.4.9-5.5 5 1.5 7.3L12 18l-6.5 3.5 1.5-7.3-5.5-5 7.4-.9z'/%3E%3C/svg%3E")
    center / 13px 13px no-repeat;
  box-shadow: 0 3px 0 rgba(233, 162, 59, 0.35), 0 0 0 3px rgba(255, 214, 107, 0.22);
  transition: transform 0.15s, box-shadow 0.15s;
}
.speed-slider:hover::-webkit-slider-thumb {
  transform: scale(1.08) rotate(-6deg);
}
.speed-slider:active::-webkit-slider-thumb {
  transform: scale(0.96);
  box-shadow: 0 1px 0 rgba(233, 162, 59, 0.35), 0 0 0 4px rgba(255, 214, 107, 0.3);
}
.speed-slider::-moz-range-track {
  height: 14px;
  border-radius: 999px;
  border: 2px solid #fff;
  background: linear-gradient(90deg, #9fe0c4 0%, #ffd2a6 var(--pct), #f7ead7 var(--pct), #f7ead7 100%);
  box-shadow: inset 0 1px 2px rgba(120, 96, 60, 0.12), 0 2px 0 rgba(206, 176, 132, 0.22);
}
.speed-slider::-moz-range-thumb {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 2.5px solid #ffb552;
  background: #fffdf7
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='%23ffb552' d='M12 1.5l3.1 6.8 7.4.9-5.5 5 1.5 7.3L12 18l-6.5 3.5 1.5-7.3-5.5-5 7.4-.9z'/%3E%3C/svg%3E")
    center / 12px 12px no-repeat;
  box-shadow: 0 3px 0 rgba(233, 162, 59, 0.35), 0 0 0 3px rgba(255, 214, 107, 0.22);
}
.speed-ticks {
  display: flex;
  justify-content: space-between;
  margin-top: -3px;
  padding: 0 1px;
  font-family: 'Baloo 2', var(--font-body);
  font-size: 10px;
  font-weight: 700;
  line-height: 1.2;
  color: #a3917a;
  pointer-events: none;
  user-select: none;
}
.card-body {
  margin-top: 6px;
}
.notes {
  font-size: 11.5px;
  color: var(--muted);
  margin: 2px 0;
  line-height: 1.5;
}
.gtr-hint {
  font-size: 11.5px;
  color: var(--accent-dark);
  background: var(--accent-soft);
  border-radius: 12px;
  padding: 7px 11px;
  margin: 4px 0 5px;
  line-height: 1.6;
}
@media (max-width: 720px) {
  .card {
    padding: 18px 13px 13px;
    border-radius: 20px;
  }
  .card::before {
    left: 24px;
  }
  .speed-bar {
    flex-direction: column;
    align-items: stretch;
    gap: 1px;
    margin-top: 9px;
    padding: 7px 11px 6px;
    border-radius: 15px;
  }
  .speed-head {
    gap: 7px;
    width: 100%;
  }
  .speed-tip {
    margin-left: auto;
  }
  .speed-slider-wrap {
    flex: none;
    width: 100%;
    min-width: 0;
  }
}
</style>
