<template>
  <div class="trainer-backdrop" @click.self="close">
    <section class="trainer" role="dialog" aria-label="节奏练习">
      <header class="trainer-head">
        <div class="head-left">
          <div class="trainer-label">节奏练习</div>
          <select v-model="selectedId" class="song-select" aria-label="选择练习曲目" @change="resetGame">
            <option v-for="item in songs" :key="item.id + item.title" :value="item.id">
              {{ item.title }}
            </option>
          </select>
        </div>
        <div class="hud">
          <div class="hud-item"><span>得分</span><b>{{ score }}</b></div>
          <div class="hud-item"><span>连击</span><b>{{ combo }}</b></div>
          <div class="hud-item"><span>准确率</span><b>{{ accuracyText }}</b></div>
        </div>
        <button class="close-btn" type="button" aria-label="关闭节奏练习" @click="close">✕</button>
      </header>

      <div class="meta-row">
        <span class="meta-pill">{{ song.bpm }} BPM</span>
        <span class="meta-pill">{{ isGuitar ? '吉他 · 和弦键位' : '竖笛 · A S D F J K L' }}</span>
        <span class="meta-pill">{{ notes.length }} 个音</span>
        <span class="meta-hint">看准底部判定线，音符落到线上时按下对应按键</span>
      </div>

      <div class="stage">
        <div class="highway">
          <div v-for="(lane, index) in lanes" :key="lane.key" class="lane" :class="`lane-${index + 1}`">
            <div class="lane-beam" :class="{ active: activeKeys.includes(lane.key) }" />
          </div>
          <div class="hit-line" />
          <div
            v-for="note in visibleNotes"
            :key="note.id"
            class="drop-note"
            :class="[`note-p${note.lane + 1}`]"
            :style="note.style"
          >
            <span>{{ note.label }}</span>
          </div>
          <div v-if="phase === 'countin'" class="count-in">
            <div class="count-num">{{ countdown }}</div>
            <div class="count-text">准备</div>
          </div>
          <div v-if="phase === 'result'" class="result-card">
            <h3>练习完成</h3>
            <div class="result-grid">
              <div><span>完美</span><b class="c-perfect">{{ perfectCount }}</b></div>
              <div><span>不错</span><b class="c-good">{{ goodCount }}</b></div>
              <div><span>错过</span><b class="c-miss">{{ missCount }}</b></div>
              <div><span>最大连击</span><b>{{ maxCombo }}</b></div>
              <div><span>准确率</span><b>{{ accuracyText }}</b></div>
              <div><span>得分</span><b>{{ score }}</b></div>
            </div>
            <div class="result-actions">
              <button class="btn primary" type="button" @click="startGame">再来一次</button>
              <button class="btn" type="button" @click="close">关闭</button>
            </div>
          </div>
          <transition name="pop">
            <div v-if="feedback" class="feedback" :class="feedback.cls">{{ feedback.text }}</div>
          </transition>
        </div>
      </div>

      <div class="pads" :class="{ guitar: isGuitar }">
        <button
          v-for="(lane, index) in lanes"
          :key="lane.key"
          class="pad"
          :class="[`pad-${index + 1}`, { down: activeKeys.includes(lane.key) }]"
          type="button"
          @pointerdown.prevent="pressKey(lane.key)"
        >
          <b>{{ lane.main }}</b>
          <span>{{ lane.sub }}</span>
        </button>
      </div>

      <footer class="trainer-foot">
        <button v-if="phase !== 'playing' && phase !== 'countin'" class="btn primary" type="button" @click="startGame">
          {{ phase === 'result' ? '重新开始' : '开始练习' }}
        </button>
        <button v-else class="btn" type="button" @click="stopGame">停止</button>
        <span class="foot-tip">键盘：A S D F J K L（手机可点按键）</span>
      </footer>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { NoteEvent, Song } from '../types/song'
import { parseSheetData } from '../lib/sheet'
import {
  CHORD_FREQ,
  DIGITS,
  GUITAR_CHORDS,
  NOTE_FREQ,
  NOTE_KEYS,
  type NoteKey,
} from '../lib/constants'
import { ensureAudio, playChord, playTick, playTone, preloadAudioSamples, stopAll } from '../lib/audio'
import { metroOn } from '../composables/useMetronome'
import { practiceOpen } from '../composables/usePractice'

const props = defineProps<{
  songs: Song[]
  initialSong: Song
}>()

const emit = defineEmits<{ (e: 'close'): void }>()

const selectedId = ref(props.initialSong.id)
const song = computed(() => props.songs.find((item) => item.id === selectedId.value) ?? props.initialSong)
const isGuitar = computed(() => song.value.instrument === 'guitar')

const lanes = computed(() =>
  NOTE_KEYS.map((key, index) => ({
    key,
    main: isGuitar.value ? GUITAR_CHORDS[key] : key,
    sub: isGuitar.value ? key : DIGITS[index],
  })),
)

interface JudgeNote extends NoteEvent {
  id: number
  lane: number
  targetMs: number
  status: 'pending' | 'hit' | 'miss'
  judgment: string
}

const notes = ref<JudgeNote[]>([])

function buildNotes(): JudgeNote[] {
  const { events } = parseSheetData(song.value.rows)
  return events
    .filter((ev) => NOTE_KEYS.includes(ev.note as NoteKey))
    .map((ev, index) => ({
      ...ev,
      id: index,
      lane: NOTE_KEYS.indexOf(ev.note as NoteKey),
      targetMs: ev.start * (60 / (song.value.bpm || 100)) * 1000,
      status: 'pending' as const,
      judgment: '',
    }))
}

const phase = ref<'idle' | 'countin' | 'playing' | 'result'>('idle')
const nowMs = ref(-100000)
const score = ref(0)
const combo = ref(0)
const maxCombo = ref(0)
const perfectCount = ref(0)
const goodCount = ref(0)
const missCount = ref(0)
const activeKeys = ref<string[]>([])
const feedback = ref<{ text: string; cls: string } | null>(null)
const countdown = ref(4)

const LEAD_MS = 2200
const PERFECT_MS = 80
const GOOD_MS = 170
const HIT_LINE_Y = 330

let rafId = 0
let startPerf = 0
let lastTickBeat = -999
let feedbackTimer = 0
let keyFlashTimers = new Map<string, number>()

const accuracyText = computed(() => {
  const total = perfectCount.value + goodCount.value + missCount.value
  if (!total) return '--'
  const acc = (perfectCount.value * 100 + goodCount.value * 60) / total
  return `${Math.round(acc)}%`
})

const visibleNotes = computed(() => {
  const now = nowMs.value
  return notes.value
    .filter((note) => {
      if (note.status !== 'pending') return false
      const diff = note.targetMs - now
      return diff <= LEAD_MS && diff >= -GOOD_MS
    })
    .map((note) => {
      const diff = note.targetMs - now
      const y = HIT_LINE_Y - 20 - (diff / LEAD_MS) * (HIT_LINE_Y - 30)
      const label = isGuitar.value ? GUITAR_CHORDS[note.note as NoteKey] : note.note
      return {
        id: note.id,
        lane: note.lane,
        label,
        style: {
          left: `${(note.lane / 7) * 100}%`,
          width: `${100 / 7}%`,
          transform: `translateY(${y}px)`,
        },
      }
    })
})

function stopLoop(): void {
  if (rafId) {
    cancelAnimationFrame(rafId)
    rafId = 0
  }
}

function clearFeedbackLater(): void {
  if (feedbackTimer) window.clearTimeout(feedbackTimer)
  feedbackTimer = window.setTimeout(() => {
    feedback.value = null
  }, 420)
}

function showFeedback(text: string, cls: string): void {
  feedback.value = { text, cls }
  clearFeedbackLater()
}

function flashLane(key: string): void {
  if (!activeKeys.value.includes(key)) activeKeys.value = [...activeKeys.value, key]
  const old = keyFlashTimers.get(key)
  if (old) window.clearTimeout(old)
  const timer = window.setTimeout(() => {
    activeKeys.value = activeKeys.value.filter((item) => item !== key)
  }, 120)
  keyFlashTimers.set(key, timer)
}

function resetGame(): void {
  stopLoop()
  stopAll()
  phase.value = 'idle'
  nowMs.value = -100000
  score.value = 0
  combo.value = 0
  maxCombo.value = 0
  perfectCount.value = 0
  goodCount.value = 0
  missCount.value = 0
  feedback.value = null
  activeKeys.value = []
  notes.value = buildNotes()
}

async function startGame(): Promise<void> {
  ensureAudio()
  if (!isGuitar.value) await preloadAudioSamples()
  resetGame()
  const beatMs = (60 / (song.value.bpm || 100)) * 1000
  notes.value = buildNotes()
  const countInMs = 4 * beatMs
  startPerf = performance.now() + countInMs
  lastTickBeat = -5
  phase.value = 'countin'
  const startAt = startPerf
  const frame = (): void => {
    const now = performance.now() - startAt
    nowMs.value = now
    if (now < 0) {
      phase.value = 'countin'
      countdown.value = Math.max(1, Math.ceil(-now / beatMs))
    } else {
      phase.value = 'playing'
    }
    const musicBeat = now / beatMs
    const floorBeat = Math.floor(musicBeat)
    if (floorBeat > lastTickBeat) {
      lastTickBeat = floorBeat
      if (metroOn.value && floorBeat >= -4) {
        playTick(0, floorBeat % 4 === 0 ? 0.009 : 0.005)
      }
    }
    // 超时未按 -> Miss
    for (const note of notes.value) {
      if (note.status === 'pending' && (note.targetMs ?? 0) < now - GOOD_MS) {
        note.status = 'miss'
        note.judgment = 'miss'
        missCount.value += 1
        combo.value = 0
      }
    }
    const lastTarget = notes.value.length ? Math.max(...notes.value.map((n) => n.targetMs ?? 0)) : 0
    if (now > lastTarget + 900) {
      stopLoop()
      phase.value = 'result'
      activeKeys.value = []
      return
    }
    rafId = requestAnimationFrame(frame)
  }
  rafId = requestAnimationFrame(frame)
}

function stopGame(): void {
  stopLoop()
  stopAll()
  phase.value = 'idle'
  activeKeys.value = []
  notes.value = notes.value.map((note) => ({ ...note, status: 'pending' }))
}

function judgePress(key: NoteKey): void {
  if (phase.value !== 'playing') return
  const now = nowMs.value
  let best: JudgeNote | null = null
  let bestDiff = Number.POSITIVE_INFINITY
  for (const note of notes.value) {
    if (note.status !== 'pending' || note.note !== key) continue
    const diff = Math.abs((note.targetMs ?? 0) - now)
    if (diff <= GOOD_MS && diff < bestDiff) {
      best = note
      bestDiff = diff
    }
  }
  if (!best) {
    showFeedback('错音', 'c-miss')
    combo.value = 0
    return
  }
  best.status = 'hit'
  if (bestDiff <= PERFECT_MS) {
    best.judgment = 'perfect'
    perfectCount.value += 1
    score.value += 100 + Math.min(combo.value, 30) * 2
    combo.value += 1
    showFeedback('完美', 'c-perfect')
  } else {
    best.judgment = 'good'
    goodCount.value += 1
    score.value += 60 + Math.min(combo.value, 30)
    combo.value += 1
    showFeedback('不错', 'c-good')
  }
  maxCombo.value = Math.max(maxCombo.value, combo.value)
}

function playKeySound(key: NoteKey): void {
  ensureAudio()
  if (isGuitar.value) {
    playChord(CHORD_FREQ[GUITAR_CHORDS[key]], 420, 0, 0.22)
  } else {
    playTone(NOTE_FREQ[key], 360, 0, 0.3)
  }
}

function pressKey(key: string): void {
  if (!NOTE_KEYS.includes(key as NoteKey)) return
  flashLane(key)
  playKeySound(key as NoteKey)
  judgePress(key as NoteKey)
}

const KEY_MAP: Record<string, NoteKey> = {
  KeyA: 'A',
  KeyS: 'S',
  KeyD: 'D',
  KeyF: 'F',
  KeyJ: 'J',
  KeyK: 'K',
  KeyL: 'L',
}
const heldCodes = new Set<string>()

function onKeyDown(event: KeyboardEvent): void {
  const target = event.target as HTMLElement | null
  if (target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)) return
  const key = KEY_MAP[event.code]
  if (!key) return
  event.preventDefault()
  if (heldCodes.has(event.code)) return
  heldCodes.add(event.code)
  pressKey(key)
}

function onKeyUp(event: KeyboardEvent): void {
  heldCodes.delete(event.code)
}

function close(): void {
  emit('close')
}

watch(
  () => props.initialSong.id,
  () => {
    selectedId.value = props.initialSong.id
    resetGame()
  },
)

onMounted(() => {
  practiceOpen.value = true
  resetGame()
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
})

onBeforeUnmount(() => {
  practiceOpen.value = false
  stopLoop()
  stopAll()
  if (feedbackTimer) window.clearTimeout(feedbackTimer)
  keyFlashTimers.forEach((timer) => window.clearTimeout(timer))
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('keyup', onKeyUp)
})

</script>

<style scoped>
.trainer-backdrop {
  position: fixed;
  inset: 0;
  z-index: 100;
  background: rgba(8, 14, 13, 0.72);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 18px;
}
.trainer {
  width: min(760px, 100%);
  max-height: calc(100vh - 36px);
  overflow-y: auto;
  background: #111c1a;
  color: #f4efe4;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 20px;
  padding: 18px 20px 16px;
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.5);
}
.trainer-head {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.head-left {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1;
  min-width: 220px;
}
.trainer-label {
  font-size: 13px;
  font-weight: 700;
  color: #9fbfa9;
  letter-spacing: 2px;
  white-space: nowrap;
}
.song-select {
  flex: 1;
  min-width: 150px;
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 10px;
  padding: 7px 10px;
  font-size: 14px;
  outline: none;
}
.song-select option {
  color: #1f2a26;
}
.hud {
  display: flex;
  gap: 16px;
  align-items: center;
}
.hud-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 44px;
}
.hud-item span {
  font-size: 10px;
  color: #9ba99f;
  letter-spacing: 1px;
}
.hud-item b {
  font-size: 17px;
  font-variant-numeric: tabular-nums;
}
.close-btn {
  width: 34px;
  height: 34px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(255, 255, 255, 0.08);
  color: #fff;
  cursor: pointer;
  font-size: 15px;
}
.close-btn:hover {
  background: rgba(255, 255, 255, 0.18);
}
.meta-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin: 12px 0 10px;
  font-size: 12px;
}
.meta-pill {
  background: rgba(255, 255, 255, 0.09);
  border-radius: 999px;
  padding: 2px 10px;
  color: #cdd8cf;
}
.meta-hint {
  color: #9ba99f;
  margin-left: auto;
}
.stage {
  border-radius: 16px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background:
    linear-gradient(180deg, rgba(74, 124, 89, 0.16), rgba(10, 18, 16, 0.9)),
    repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.05) 0 1px, transparent 1px calc(100% / 7));
}
.highway {
  position: relative;
  height: 400px;
  overflow: hidden;
}
.lane {
  position: absolute;
  top: 0;
  bottom: 0;
  width: calc(100% / 7);
  display: flex;
  justify-content: center;
}
.lane-1 { left: 0; }
.lane-2 { left: 14.2857%; }
.lane-3 { left: 28.5714%; }
.lane-4 { left: 42.8571%; }
.lane-5 { left: 57.1428%; }
.lane-6 { left: 71.4285%; }
.lane-7 { left: 85.7142%; }
.lane-beam {
  width: 70%;
  height: 100%;
  background: linear-gradient(180deg, transparent, rgba(255, 255, 255, 0.035) 70%, rgba(255, 255, 255, 0.08));
  transition: background 0.1s;
}
.lane-beam.active {
  background: linear-gradient(180deg, transparent, rgba(122, 201, 153, 0.18) 55%, rgba(122, 201, 153, 0.4));
}
.hit-line {
  position: absolute;
  left: 0;
  right: 0;
  top: 330px;
  height: 5px;
  background: linear-gradient(90deg, transparent, #7ac999 12%, #b9f2ce 50%, #7ac999 88%, transparent);
  box-shadow: 0 0 18px rgba(122, 201, 153, 0.55);
  z-index: 3;
}
.drop-note {
  position: absolute;
  top: 0;
  height: 46px;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2;
  pointer-events: none;
}
.drop-note span {
  width: 78%;
  height: 42px;
  border-radius: 11px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
  font-weight: 800;
  font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
  background: #e7f1e9;
  color: #1d3b2b;
  border: 1px solid rgba(255, 255, 255, 0.35);
  box-shadow: 0 0 14px rgba(122, 201, 153, 0.35);
}
.drop-note.note-p2 span { background: #e8f2fb; color: #1f4e6e; }
.drop-note.note-p3 span { background: #eeeafc; color: #423185; }
.drop-note.note-p4 span { background: #fceee5; color: #8a3a16; }
.drop-note.note-p5 span { background: #fbf1cf; color: #7a5810; }
.drop-note.note-p6 span { background: #e2f6f4; color: #145e5e; }
.drop-note.note-p7 span { background: #f9e7f1; color: #742a54; }
.count-in {
  position: absolute;
  inset: 0;
  z-index: 6;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: rgba(9, 16, 14, 0.78);
}
.count-num {
  font-size: 74px;
  font-weight: 800;
  color: #d9f7e4;
  line-height: 1;
  text-shadow: 0 0 30px rgba(122, 201, 153, 0.5);
}
.count-text {
  font-size: 14px;
  letter-spacing: 5px;
  color: #a9c9b4;
  margin-top: 12px;
}
.result-card {
  position: absolute;
  inset: 18px;
  z-index: 6;
  background: rgba(15, 26, 23, 0.95);
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
}
.result-card h3 {
  margin: 0;
  font-size: 22px;
  letter-spacing: 2px;
}
.result-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px 22px;
  text-align: center;
}
.result-grid span {
  display: block;
  font-size: 11px;
  color: #9ba99f;
  margin-bottom: 2px;
}
.result-grid b {
  font-size: 20px;
}
.c-perfect { color: #8be0ae; }
.c-good { color: #f0cf7a; }
.c-miss { color: #f09a86; }
.result-actions {
  display: flex;
  gap: 10px;
}
.feedback {
  position: absolute;
  top: 38%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 5;
  font-size: 28px;
  font-weight: 800;
  letter-spacing: 3px;
  text-shadow: 0 4px 16px rgba(0, 0, 0, 0.5);
  pointer-events: none;
}
.pop-enter-active, .pop-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}
.pop-enter-from, .pop-leave-to {
  opacity: 0;
  transform: translate(-50%, -65%) scale(0.9);
}
.pads {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 7px;
  margin-top: 12px;
}
.pad {
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(255, 255, 255, 0.08);
  color: #f4efe4;
  border-radius: 12px;
  padding: 8px 4px 7px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  user-select: none;
  touch-action: none;
  transition: transform 0.07s, background 0.1s;
}
.pad b {
  font-size: 20px;
  line-height: 1.1;
  font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
}
.pad span {
  font-size: 10px;
  color: #9ba99f;
}
.pad.down {
  background: #2f8f72;
  border-color: #7ac999;
  transform: scale(0.95);
}
.pad.down span {
  color: #e7f1e9;
}
.trainer-foot {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 12px;
  flex-wrap: wrap;
}
.btn {
  padding: 8px 18px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.22);
  background: transparent;
  color: #f4efe4;
  cursor: pointer;
  font-size: 13.5px;
  font-weight: 600;
}
.btn:hover {
  background: rgba(255, 255, 255, 0.1);
}
.btn.primary {
  background: #2f8f72;
  border-color: #2f8f72;
  color: #fff;
}
.btn.primary:hover {
  filter: brightness(1.08);
}
.foot-tip {
  color: #9ba99f;
  font-size: 12px;
  margin-left: auto;
}
@media (max-width: 640px) {
  .trainer-backdrop {
    padding: 8px;
  }
  .trainer {
    padding: 14px 12px 12px;
    border-radius: 16px;
  }
  .hud {
    gap: 10px;
  }
  .meta-hint {
    display: none;
  }
  .pads {
    gap: 4px;
  }
  .pad b {
    font-size: 17px;
  }
  .foot-tip {
    display: none;
  }
}
</style>
