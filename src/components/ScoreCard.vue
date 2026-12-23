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
            <span class="title-name">{{ song.title }}</span>
            <span v-if="song.credit" class="title-credit">{{ song.credit }}</span>
          </h2>
          <p v-if="song.subtitle" class="card-sub">{{ song.subtitle }}</p>
        </div>
      </div>
      <button
        class="notation-btn"
        :class="{ active: notation === 'digit' }"
        type="button"
        :aria-pressed="notation === 'digit'"
        :title="notation === 'digit' ? '切换回字母键位 A–L' : '切换为数字键位 1–7'"
        @click="toggleNotation"
      >
        {{ notation === 'digit' ? '切换ABC' : '切换123' }}
      </button>
      <button class="practice-btn" type="button" @click="emit('practice', song)">节奏练习</button>
      <button class="play" :class="{ playing: isPlaying }" type="button" @click="togglePlay">
        {{ isPlaying ? '■ 停止' : '▶ 播放' }}
      </button>
    </div>

    <div class="meta">
      <span class="pill bpm">{{ song.bpm }} BPM</span>
      <span class="pill" :class="`d${song.difficulty}`">{{ DIFF_LABEL[song.difficulty] || '进阶' }}</span>
      <span v-for="tag in song.tags" :key="tag" class="pill">{{ tag }}</span>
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
      <div v-if="hasGuitar" class="gtr-hint">
        吉他伴奏谱（非竖笛旋律）：键位对应和弦 A=C · S=Dm · D=Em · F=F · J=G · K=Am · L=G7，下方直接显示和弦名。
      </div>
      <div v-if="song.notes" class="notes">注：{{ song.notes }}</div>

      <div class="sheet-wrap" @click="onSheetClick">
        <SheetGrid :rows="song.rows" :instrument="song.instrument" :notation="notation" />
      </div>
    </div>

  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import type { Song } from '../types/song'
import { parseSheetData, type Notation } from '../lib/sheet'
import {
  CHORD_FREQ,
  DIFF_LABEL,
  GUITAR_CHORDS,
  NOTE_FREQ,
  type NoteKey,
} from '../lib/constants'
import { ensureAudio, playChord, playTick, playTone, preloadAudioSamples, registerStopHook, stopAll } from '../lib/audio'
import { metroOn } from '../composables/useMetronome'
import SheetGrid from './SheetGrid.vue'

const props = defineProps<{ song: Song }>()
const emit = defineEmits<{ (e: 'practice', song: Song): void }>()
const cardEl = ref<HTMLElement | null>(null)
const isPlaying = ref(false)
const expanded = ref(false)
const notation = ref<Notation>('letter')
let rafId = 0

const hasGuitar = computed(() => props.song.instrument === 'guitar')

function toggleNotation(): void {
  notation.value = notation.value === 'digit' ? 'letter' : 'digit'
}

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

async function togglePlay(): Promise<void> {
  if (isPlaying.value) {
    stopAll()
    return
  }
  stopAll()
  if (!expanded.value) {
    expanded.value = true
    await nextTick()
  }
  if (!hasGuitar.value) await preloadAudioSamples()
  ensureAudio()
  isPlaying.value = true
  const { events, totalBeats } = parseSheetData(props.song.rows)
  const beatSec = 60 / (props.song.bpm || 100)
  const startDelay = 0.12

  events.forEach((ev) => {
    // 音频模块的 when 参数是“相对当前时间的延迟秒数”，不能传入绝对时间
    const when = startDelay + ev.start * beatSec
    const durMs = ev.dur * beatSec * 1000 * 0.94
    if (hasGuitar.value) {
      const freq = CHORD_FREQ[GUITAR_CHORDS[ev.note as NoteKey]]
      if (freq) playChord(freq, durMs, when, 0.24)
    } else {
      const freq = NOTE_FREQ[ev.note as NoteKey]
      if (freq) playTone(freq, durMs, when, 0.3)
    }
  })

  registerStopHook(cleanup)

  const el = cardEl.value
  const unitEls = el ? Array.from(el.querySelectorAll<HTMLElement>('.unit')) : []
  const beatEls = el ? Array.from(el.querySelectorAll<HTMLElement>('.beat')) : []
  const playStartMs = performance.now() + startDelay * 1000
  const totalSec = totalBeats * beatSec
  let lastTickBeat = -1

  const frame = (): void => {
    const elapsed = (performance.now() - playStartMs) / 1000
    const beatNow = elapsed / beatSec
    if (elapsed > totalSec + 0.42) {
      stopAll()
      return
    }
    const currentBeat = Math.floor(beatNow)
    if (currentBeat > lastTickBeat) {
      lastTickBeat = currentBeat
      if (metroOn.value && currentBeat >= 0 && currentBeat < Math.ceil(totalBeats - 1e-6)) {
        playTick(0, currentBeat % 4 === 0 ? 0.009 : 0.005)
      }
    }
    unitEls.forEach((unit) => {
      const start = Number(unit.dataset.start)
      const dur = Number(unit.dataset.dur)
      unit.classList.toggle('active', elapsed >= 0 && beatNow >= start && beatNow < start + dur + 1e-6)
    })
    beatEls.forEach((beat) => {
      beat.classList.toggle('playing-beat', Boolean(beat.querySelector('.unit.active')))
    })
    rafId = requestAnimationFrame(frame)
  }
  rafId = requestAnimationFrame(frame)
}

function onSheetClick(event: MouseEvent): void {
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
  stopPlayback()
})
</script>

<style scoped>
.card {
  position: relative;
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
  color: #857562;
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
  color: #8a7b68;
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
}
</style>
