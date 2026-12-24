<template>
  <div class="trainer-backdrop" @click.self="close">
    <section ref="trainerEl" class="trainer" role="dialog" aria-modal="true" aria-label="节奏练习" tabindex="-1">
      <div v-if="orientHint" class="orient-hint" role="status">{{ orientHint }}</div>
      <header class="trainer-head">
        <div class="head-left">
          <div class="trainer-label">节奏练习</div>
          <select v-model="selectedId" class="song-select" :disabled="isRunning || starting" aria-label="选择练习曲目">
            <option v-for="item in songs" :key="item.id + item.title" :value="item.id">
              {{ item.title }}
            </option>
          </select>
        </div>
        <div class="hud">
          <template v-if="isRelaxed">
            <div class="hud-item"><span>按对</span><b>{{ hitCount }}</b></div>
            <div class="hud-item"><span>总音数</span><b>{{ totalNotes }}</b></div>
          </template>
          <template v-else>
            <div class="hud-item"><span>得分</span><b>{{ score }}</b></div>
            <div class="hud-item"><span>连击</span><b>{{ combo }}</b></div>
            <div class="hud-item"><span>准确率</span><b>{{ accuracyText }}</b></div>
          </template>
        </div>
        <button class="close-btn" type="button" aria-label="关闭节奏练习" @click="close">✕</button>
      </header>

      <div class="options">
        <div class="opt-group">
          <span class="opt-label">速度</span>
          <div class="seg">
            <button
              v-for="option in SPEED_OPTIONS"
              :key="option"
              class="seg-btn"
              :class="{ active: speed === option }"
              type="button"
              :disabled="isRunning"
              :aria-pressed="speed === option"
              @click="speed = option"
            >
              {{ option }}x
            </button>
          </div>
        </div>
        <div class="opt-group">
          <span class="opt-label">模式</span>
          <div class="seg">
            <button
              v-for="option in MODE_OPTIONS"
              :key="option.value"
              class="seg-btn"
              :class="{ active: mode === option.value }"
              type="button"
              :disabled="isRunning"
              :title="option.title"
              :aria-pressed="mode === option.value"
              @click="mode = option.value"
            >
              {{ option.label }}
            </button>
          </div>
        </div>
        <div class="opt-group loop-group">
          <button
            class="loop-toggle"
            :class="{ active: loopOn }"
            type="button"
            :disabled="isRunning"
            :aria-pressed="loopOn"
            title="框选两小节反复练习（不计入最佳成绩）"
            @click="loopOn = !loopOn"
          >
            AB 循环 {{ loopOn ? '开' : '关' }}
          </button>
          <template v-if="loopOn">
            <select v-model.number="loopStartBar" class="bar-select" :disabled="isRunning" aria-label="循环起始小节">
              <option v-for="n in totalBars" :key="n" :value="n">第 {{ n }} 小节</option>
            </select>
            <span class="loop-dash">–</span>
            <select v-model.number="loopEndBar" class="bar-select" :disabled="isRunning" aria-label="循环结束小节">
              <option v-for="n in totalBars" :key="n" :value="n">第 {{ n }} 小节</option>
            </select>
            <span class="loop-info">{{ segmentDescription }}</span>
          </template>
        </div>
      </div>

      <div class="meta-row">
        <span class="meta-pill">{{ song.bpm }} BPM</span>
        <span class="meta-pill">{{ isGuitar ? `吉他 · ${guitarOrderLabel}` : '竖笛 · A S D F J K L' }}</span>
        <span class="meta-pill">{{ notes.length }} 个音{{ loopOn ? ' / 段' : '' }}</span>
        <span class="meta-pill">{{ speed }}x{{ mode !== 'standard' ? ' · ' + modeLabel : '' }}</span>
        <span class="meta-hint">看准底部判定线，音符落到线上时按下对应按键</span>
      </div>

      <div class="best-line">
        <template v-if="best">
          <span class="best-badge">最佳</span>
          {{ best.score }} 分 · 最高连击 {{ best.combo }} · 最佳准确率 {{ best.accuracy ?? '--' }}%
        </template>
        <template v-else>还没有标准模式的最佳成绩，完成一次练习留下记录吧</template>
        <span v-if="songHistory.length" class="best-history-count">· 已练习 {{ songHistory.length }} 次</span>
      </div>

      <div class="stage-grid" :style="{ '--stage-h': highwayHeight + 'px' }">
        <div class="stage">
          <div class="highway" :style="{ height: highwayHeight + 'px' }">
            <div v-for="(lane, index) in lanes" :key="lane.key" class="lane" :class="`lane-${index + 1}`">
              <div class="lane-beam" :class="{ active: activeKeys.includes(lane.key) }" />
            </div>
            <div class="hit-line" :style="{ top: hitLineY + 'px' }" />
            <div
              v-for="note in visibleNotes"
              :key="note.id"
              class="drop-note"
              :class="[`note-p${note.lane + 1}`]"
              :style="note.style"
            >
              <span :class="{ 'hidden-label': mode === 'blind' }">
                {{ note.label }}
                <em v-if="note.sub" class="drop-sub">{{ note.sub }}</em>
              </span>
            </div>
            <div v-if="phase === 'countin'" class="count-in">
              <div class="count-num">{{ countdown }}</div>
              <div class="count-text">准备 · {{ speed }}x</div>
            </div>
            <div v-if="phase === 'result'" class="result-card">
              <h3>练习完成</h3>
              <div v-if="isRelaxed" class="result-grid relaxed">
                <div><span>按对</span><b class="c-perfect">{{ hitCount }}</b></div>
                <div><span>速度</span><b>{{ recordSnapshot?.speed ?? speed }}x</b></div>
                <div><span>循环</span><b>{{ recordSnapshot?.loop ? 'AB 循环' : '整曲' }}</b></div>
              </div>
              <div v-else class="result-grid">
                <div><span>完美</span><b class="c-perfect">{{ perfectCount }}</b></div>
                <div><span>不错</span><b class="c-good">{{ goodCount }}</b></div>
                <div><span>错过</span><b class="c-miss">{{ missCount }}</b></div>
                <div><span>最大连击</span><b>{{ maxCombo }}</b></div>
                <div><span>准确率</span><b>{{ resultAccuracy }}</b></div>
                <div><span>得分</span><b>{{ score }}</b></div>
              </div>
              <div v-if="newBest.score || newBest.combo || newBest.accuracy" class="new-best">
                <span v-if="newBest.score">新纪录 · 最高分</span>
                <span v-if="newBest.combo">新纪录 · 最高连击</span>
                <span v-if="newBest.accuracy">新纪录 · 最佳准确率</span>
              </div>
              <p v-if="isRelaxed" class="result-tip">只提示模式不计分，放松跟拍就好</p>
              <p v-else-if="recordSnapshot?.loop" class="result-tip">AB 循环练习不计入最佳成绩</p>
              <div class="result-actions">
                <button class="btn primary" type="button" @click="startGame">
                  {{ recordSnapshot?.loop ? '再练一遍' : '再来一次' }}
                </button>
                <button class="btn" :class="{ done: learned }" type="button" @click="toggleLearned(song.id)">
                  {{ learned ? '✓ 已学会' : '标记已学会' }}
                </button>
                <button class="btn" type="button" @click="close">关闭</button>
              </div>
            </div>
            <transition name="pop">
              <div v-if="feedback" class="feedback" :class="feedback.cls">{{ feedback.text }}</div>
            </transition>
          </div>
        </div>

        <div class="sheet-pane" :class="{ blind: mode === 'blind' }">
          <div class="pane-head">
            <span>谱面 · 当前音高亮</span>
            <span class="pane-sub">{{ loopOn ? `第 ${segment.startBar}–${segment.endBar} 小节循环` : '整曲' }}</span>
          </div>
          <div ref="sheetScrollEl" class="sheet-scroll">
            <SheetGrid
              :rows="song.rows"
              :instrument="song.instrument"
              :notation="sheetNotation"
              :practice-start="practiceStart"
              :mask="mode === 'blind'"
            />
          </div>
        </div>
      </div>

      <div class="pads" :class="{ guitar: isGuitar }">
        <button
          v-for="(lane, index) in lanes"
          :key="lane.key"
          class="pad"
          :class="[`pad-${index + 1}`, { down: activeKeys.includes(lane.key), blind: mode === 'blind' }]"
          type="button"
          @pointerdown.prevent="pressKey(lane.key)"
        >
          <b>{{ mode === 'blind' ? '?' : lane.main }}</b>
          <span>{{ mode === 'blind' ? '·' : lane.sub }}</span>
        </button>
      </div>

      <footer class="trainer-foot">
        <button v-if="!isRunning" class="btn primary" type="button" :disabled="starting" @click="startGame">
          {{ phase === 'result' ? '重新开始' : '开始练习' }}
        </button>
        <button v-else class="btn" type="button" @click="stopGame">停止</button>
        <button
          v-if="showOrientBtn"
          class="orient-btn"
          type="button"
          :title="orientTitle"
          :aria-label="orientTitle"
          @click="switchOrientation"
        >
          <span class="orient-icon" aria-hidden="true">⟳</span>{{ isLandscapeView ? '竖屏练习' : '横屏练习' }}
        </button>
        <span class="foot-tip">键盘：A S D F J K L（手机可点按键）{{ loopOn ? ' · AB 循环中' : '' }}</span>
      </footer>

      <details v-if="songHistory.length" class="history-box">
        <summary>本曲历史练习记录（共 {{ historyTotal }} 条，展示最近 {{ songHistory.length }} 条）</summary>
        <ul>
          <li v-for="(item, index) in songHistory" :key="item.at + '-' + index">
            <span class="hist-time">{{ formatRecordTime(item.at) }}</span>
            <span class="hist-main">{{ modeLabelOf(item.mode) }} · {{ item.speed }}x<span v-if="item.loop"> · AB循环</span></span>
            <span class="hist-stats">
              <template v-if="item.accuracy !== null">{{ item.score }} 分 · 连击 {{ item.maxCombo }} · {{ item.accuracy }}%</template>
              <template v-else>按对 {{ item.perfect + item.good }} 个音</template>
            </span>
          </li>
        </ul>
      </details>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import type { NoteEvent, Song } from '../types/song'
import {
  CHORD_FREQ,
  DIGITS,
  GUITAR_CHORDS,
  NOTE_FREQ,
  NOTE_KEYS,
  type NoteKey,
} from '../lib/constants'
import {
  ensureAudio,
  playChord,
  playTickAt,
  playTone,
  preloadAudioSamples,
  stopAll,
} from '../lib/audio'
import { getBarRanges } from '../lib/sheet'
import {
  MODE_LABEL,
  MODE_OPTIONS,
  SPEED_OPTIONS,
  buildPracticeNotes,
  calcAccuracy,
  formatRecordTime,
  type NewBestFlags,
  type PracticeMode,
  type PracticeRecord,
  type PracticeSpeed,
} from '../lib/practice'
import { metroOn } from '../composables/useMetronome'
import { practiceOpen } from '../composables/usePractice'
import { guitarNotation, notation } from '../composables/usePrefs'
import { profile, recordPractice, toggleLearned } from '../composables/useProfile'
import type { Notation } from '../lib/sheet'
import SheetGrid from './SheetGrid.vue'

const props = defineProps<{
  songs: Song[]
  initialSong: Song
}>()

const emit = defineEmits<{ (e: 'close'): void }>()

const trainerEl = ref<HTMLElement | null>(null)
const sheetScrollEl = ref<HTMLElement | null>(null)
const selectedId = ref(props.initialSong.id)
const song = computed(() => props.songs.find((item) => item.id === selectedId.value) ?? props.initialSong)
const isGuitar = computed(() => song.value.instrument === 'guitar')

const chordFirst = computed(() => guitarNotation.value === 'chord')
const sheetNotation = computed<Notation>(() => {
  if (isGuitar.value) return chordFirst.value ? 'digit' : 'letter'
  return notation.value
})
const guitarOrderLabel = computed(() => (chordFirst.value ? '和弦 → 按键' : '按键 → 和弦'))
const lanes = computed(() =>
  NOTE_KEYS.map((key, index) => {
    const digitMode = sheetNotation.value === 'digit'
    if (isGuitar.value) {
      return chordFirst.value
        ? { key, main: GUITAR_CHORDS[key], sub: key }
        : { key, main: key, sub: GUITAR_CHORDS[key] }
    }
    return {
      key,
      main: digitMode ? DIGITS[index] : key,
      sub: digitMode ? key : DIGITS[index],
    }
  }),
)

const speed = ref<PracticeSpeed>(1)
const mode = ref<PracticeMode>('standard')
const isRelaxed = computed(() => mode.value === 'relaxed')
const modeLabel = computed(() => MODE_LABEL[mode.value])
const modeLabelOf = (value: PracticeMode): string => MODE_LABEL[value]

const baseBeatMs = computed(() => 60000 / (song.value.bpm || 100))
const beatMs = computed(() => baseBeatMs.value / speed.value)

const barRanges = computed(() => getBarRanges(song.value.rows))
const totalBars = computed(() => Math.max(1, barRanges.value.length))
const loopOn = ref(false)
const loopStartBar = ref(1)
const loopEndBar = ref(Math.min(2, totalBars.value))

const segment = computed(() => {
  const ranges = barRanges.value
  if (!loopOn.value || !ranges.length) {
    const beats = ranges.reduce((sum, item) => sum + item.beats, 0)
    return { startBeat: 0, endBeat: beats, beats, loop: false, startBar: 1, endBar: ranges.length }
  }
  const startBar = Math.min(Math.max(1, loopStartBar.value), ranges.length)
  const endBar = Math.min(Math.max(startBar, loopEndBar.value), ranges.length)
  const first = ranges[startBar - 1]
  const last = ranges[endBar - 1]
  const startBeat = first.start
  const endBeat = last.start + last.beats
  return { startBeat, endBeat, beats: endBeat - startBeat, loop: true, startBar, endBar }
})
const segmentDescription = computed(() => `${segment.value.beats} 拍 · 反复练习`)

interface JudgeNote extends NoteEvent {
  id: number
  lane: number
  targetMs: number
  sheetStart: number
  status: 'pending' | 'hit' | 'miss' | 'passed'
  judgment: string
}

// 音符列表只在开局变化，过程中只读取/改写普通对象，避免深层响应式代理与逐帧依赖收集
const notes = shallowRef<JudgeNote[]>([])

function buildNotes(): JudgeNote[] {
  const current = segment.value
  const range = current.loop ? { startBeat: current.startBeat, endBeat: current.endBeat } : undefined
  const events = buildPracticeNotes(song.value.rows, song.value.bpm, speed.value, range)
  return events.map((ev, index) => ({
    id: index,
    note: ev.note,
    dur: ev.dur,
    start: ev.start,
    sheetStart: ev.sheetStart,
    lane: NOTE_KEYS.indexOf(ev.note as NoteKey),
    targetMs: ev.targetMs,
    status: 'pending',
    judgment: '',
  }))
}

const phase = ref<'idle' | 'countin' | 'playing' | 'result'>('idle')
const isRunning = computed(() => phase.value === 'countin' || phase.value === 'playing')
const starting = ref(false)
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
const newBest = ref<NewBestFlags>({ score: false, combo: false, accuracy: false })
const recordSnapshot = ref<PracticeRecord | null>(null)

const hitCount = computed(() => perfectCount.value + goodCount.value)
const totalNotes = computed(() => notes.value.length)
const learned = computed(() => profile.value.learned.includes(song.value.id))
const best = computed(() => profile.value.bests[song.value.id] ?? null)
const historyTotal = computed(() => profile.value.records.filter((item) => item.songId === song.value.id).length)
const songHistory = computed(() =>
  profile.value.records.filter((item) => item.songId === song.value.id).slice(0, 20),
)

const LEAD_MS = 2200
const PERFECT_MS = 80
const GOOD_MS = 170

const isLandscapeView = ref(
  typeof window !== 'undefined' && window.innerWidth > window.innerHeight,
)
const isLandscapeCompact = ref(
  typeof window !== 'undefined' && window.innerWidth > window.innerHeight && window.innerHeight <= 540,
)
const showOrientBtn = ref(false)
const orientHint = ref('')
const stageBelow = ref(70)
const initialCompact =
  typeof window !== 'undefined' && window.innerWidth > window.innerHeight && window.innerHeight <= 540
const hitLineY = ref(
  initialCompact
    ? Math.max(96, Math.min(150, Math.round(window.innerHeight * 0.32)))
    : typeof window !== 'undefined' && window.innerWidth <= 640
      ? 250
      : 330,
)
const highwayHeight = computed(() => hitLineY.value + stageBelow.value)
const orientTitle = computed(() =>
  isLandscapeView.value
    ? '切换为竖屏练习（浏览器不支持自动旋转时请把手机竖回来）'
    : '切换为横屏练习（浏览器不支持自动旋转时请把手机横过来）',
)
let orientHintTimer = 0
let viewportTimer = 0
let enteredFullscreen = false
let lockedOrientation = false

function readSafeInset(name: string): number {
  try {
    const raw = getComputedStyle(document.documentElement).getPropertyValue(name)
    const value = parseFloat(raw)
    return Number.isFinite(value) ? value : 0
  } catch {
    return 0
  }
}

function updateViewport(): void {
  if (typeof window === 'undefined') return
  const w = window.innerWidth
  const h = window.innerHeight
  const landscape = w > h
  const usableH = Math.max(260, h - readSafeInset('--safe-top') - readSafeInset('--safe-bottom'))
  isLandscapeView.value = landscape
  isLandscapeCompact.value = landscape && usableH <= 540
  showOrientBtn.value =
    (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches) ||
    Math.min(w, h) <= 640
  if (isLandscapeCompact.value) {
    hitLineY.value = Math.max(96, Math.min(150, Math.round(usableH * 0.32)))
    stageBelow.value = 46
  } else if (w <= 640) {
    // 竖屏时按可用高度自适应跑道高度，给谱面、按键和开始按钮留出空间
    if (usableH < 720) {
      hitLineY.value = Math.max(120, Math.min(170, Math.round(usableH * 0.23)))
    } else {
      hitLineY.value = Math.max(170, Math.min(250, Math.round(usableH * 0.3)))
    }
    stageBelow.value = 70
  } else {
    hitLineY.value = 330
    stageBelow.value = 70
  }
}

function scheduleViewportUpdate(): void {
  updateViewport()
  if (viewportTimer) window.clearTimeout(viewportTimer)
  viewportTimer = window.setTimeout(updateViewport, 150)
}

/** 尝试全屏并锁定横竖屏；浏览器不支持时提示用户手动旋转，布局会随方向自动切换 */
async function switchOrientation(): Promise<void> {
  const wantLandscape = !isLandscapeView.value
  const target = wantLandscape ? 'landscape' : 'portrait'
  let locked = false
  try {
    const root = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void
    }
    if (wantLandscape && !document.fullscreenElement) {
      if (typeof root.requestFullscreen === 'function') await root.requestFullscreen()
      else if (typeof root.webkitRequestFullscreen === 'function') {
        await Promise.resolve(root.webkitRequestFullscreen())
      }
      enteredFullscreen = true
    }
    const orientation = screen.orientation as
      | (ScreenOrientation & { lock?: (value: string) => Promise<void> })
      | undefined
    if (orientation && typeof orientation.lock === 'function') {
      await orientation.lock(target)
      lockedOrientation = true
      locked = true
    }
  } catch {
    locked = false
  }
  if (locked) {
    orientHint.value = ''
  } else {
    orientHint.value = wantLandscape
      ? '请把手机横过来，界面会自动切换为横屏练习'
      : '请把手机竖回来，界面会自动切换为竖屏练习'
    if (orientHintTimer) window.clearTimeout(orientHintTimer)
    orientHintTimer = window.setTimeout(() => {
      orientHint.value = ''
    }, 3000)
  }
  scheduleViewportUpdate()
}

let rafId = 0
let startPerf = 0
let feedbackTimer = 0
let alive = true
const keyFlashTimers = new Map<string, number>()

const accuracyText = computed(() => {
  if (isRelaxed.value) return '--'
  const acc = calcAccuracy(perfectCount.value, goodCount.value, missCount.value)
  return acc === null ? '--' : `${acc}%`
})

const resultAccuracy = computed(() => {
  const acc = recordSnapshot.value?.accuracy
  return acc === null || acc === undefined ? accuracyText.value : `${acc}%`
})

function noteLabels(note: JudgeNote): { label: string; sub: string } {
  if (mode.value === 'blind') return { label: '?', sub: '' }
  if (isGuitar.value) {
    const chord = GUITAR_CHORDS[note.note as NoteKey]
    return chordFirst.value
      ? { label: chord, sub: note.note }
      : { label: note.note, sub: chord }
  }
  return { label: note.note, sub: '' }
}

function makeNoteView(note: JudgeNote, now: number) {
  const diff = note.targetMs - now
  const y = hitLineY.value - 20 - (diff / LEAD_MS) * (hitLineY.value - 30)
  const labels = noteLabels(note)
  return {
    id: note.id,
    lane: note.lane,
    label: labels.label,
    sub: labels.sub,
    style: {
      left: `${(note.lane / 7) * 100}%`,
      width: `${100 / 7}%`,
      transform: `translate3d(0, ${y}px, 0)`,
    },
  }
}

const visibleNotes = computed(() => {
  const now = nowMs.value
  const list = notes.value
  if (mode.value === 'single') {
    for (const note of list) {
      if (note.status !== 'pending') continue
      if (note.targetMs - now > LEAD_MS) return []
      return [makeNoteView(note, now)]
    }
    return []
  }
  // 音符按时间升序排列：二分定位判定窗口起点，只遍历屏幕内可见的少量音符
  let lo = 0
  let hi = list.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (list[mid].targetMs < now - GOOD_MS) lo = mid + 1
    else hi = mid
  }
  const out = []
  for (let i = lo; i < list.length; i += 1) {
    const note = list[i]
    if (note.targetMs - now > LEAD_MS) break
    if (note.status !== 'pending') continue
    out.push(makeNoteView(note, now))
  }
  return out
})

const practiceStart = computed<number | null>(() => {
  // 每一帧 nowMs 变化都会触发重算，音符命中 / 错过时也能及时切到下一个音
  void nowMs.value
  if (phase.value !== 'countin' && phase.value !== 'playing') return null
  for (const note of notes.value) {
    if (note.status === 'pending') return note.sheetStart
  }
  return null
})

function scrollSheetToActive(): void {
  const pane = sheetScrollEl.value
  if (!pane) return
  const unit = pane.querySelector<HTMLElement>('.unit.practice-active')
  const bar = unit?.closest<HTMLElement>('.bar')
  if (!bar) return
  const paneRect = pane.getBoundingClientRect()
  const barRect = bar.getBoundingClientRect()
  const margin = 8
  if (barRect.top < paneRect.top + margin || barRect.bottom > paneRect.bottom - margin) {
    const top = pane.scrollTop + (barRect.top - paneRect.top) - margin
    if (typeof pane.scrollTo === 'function') {
      pane.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
    } else {
      pane.scrollTop = Math.max(0, top)
    }
  }
}

watch(practiceStart, () => {
  void nextTick(scrollSheetToActive)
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
  countdown.value = 4
  recordSnapshot.value = null
  newBest.value = { score: false, combo: false, accuracy: false }
  notes.value = buildNotes()
}

function resetSongConfig(): void {
  loopOn.value = false
  loopStartBar.value = 1
  loopEndBar.value = Math.min(2, totalBars.value)
}

function finishGame(reason: 'complete' | 'stop'): void {
  stopLoop()
  stopAll()
  activeKeys.value = []
  const total = notes.value.length
  const hits = perfectCount.value + goodCount.value
  const resolved = hits + missCount.value
  if (reason === 'stop' && resolved === 0) {
    resetGame()
    return
  }
  const judged = mode.value !== 'relaxed'
  const accuracy = judged ? calcAccuracy(perfectCount.value, goodCount.value, missCount.value) : null
  const durationMs = Math.max(0, Math.round(performance.now() - startPerf))
  const record: PracticeRecord = {
    at: Date.now(),
    songId: song.value.id,
    score: judged ? score.value : 0,
    maxCombo: judged ? maxCombo.value : 0,
    accuracy,
    perfect: perfectCount.value,
    good: goodCount.value,
    miss: judged ? missCount.value : Math.max(0, total - hits),
    total: judged ? resolved : hits,
    speed: speed.value,
    mode: mode.value,
    loop: loopOn.value,
    durationMs,
  }
  recordSnapshot.value = record
  newBest.value = recordPractice(record)
  phase.value = 'result'
}

async function startGame(): Promise<void> {
  if (isRunning.value || starting.value) return
  starting.value = true
  try {
    ensureAudio()
    if (!isGuitar.value) await preloadAudioSamples()
    if (!alive) return
    resetGame()
    const modeAtStart = mode.value
    const loop = loopOn.value
    const beatMsNow = beatMs.value
    const countInMs = 4 * beatMsNow
    const audio = ensureAudio()
    const audioAtStart = audio.currentTime + countInMs / 1000
    startPerf = performance.now() + countInMs
    phase.value = 'countin'
    const list = notes.value
    const segBeats = Math.max(1, segment.value.beats)
    const loopPeriodMs = segBeats * beatMsNow
    let lastTarget = list.length ? list[list.length - 1].targetMs : 0
    let missCursor = 0
    let nextTickBeat = -4
    let cycle = 0
    const maxTickBeat = loop ? Number.POSITIVE_INFINITY : segBeats
    const TICK_LOOKAHEAD_MS = 140

    const resolvePassed = (note: JudgeNote): void => {
      if (note.status !== 'pending') return
      if (modeAtStart === 'relaxed') {
        note.status = 'passed'
        note.judgment = 'passed'
      } else {
        note.status = 'miss'
        note.judgment = 'miss'
        missCount.value += 1
        combo.value = 0
      }
    }

    const frame = (): void => {
      if (!alive) return
      const now = performance.now() - startPerf
      nowMs.value = now
      if (now < 0) {
        phase.value = 'countin'
        countdown.value = Math.max(1, Math.ceil(-now / beatMsNow))
      } else {
        phase.value = 'playing'
      }

      // 节拍器前向调度：按音频时钟绝对时间排入，避免 rAF 帧间隔导致滴答抖动
      while (nextTickBeat < maxTickBeat && nextTickBeat * beatMsNow <= now + TICK_LOOKAHEAD_MS) {
        if (metroOn.value && nextTickBeat >= -4) {
          playTickAt(audioAtStart + (nextTickBeat * beatMsNow) / 1000, nextTickBeat % 4 === 0 ? 0.009 : 0.005)
        }
        nextTickBeat += 1
      }

      // AB 循环：到达段尾后把整段音符时间整体后移，无缝进入下一遍
      if (loop && now >= loopPeriodMs * (cycle + 1)) {
        while (now >= loopPeriodMs * (cycle + 1)) {
          while (missCursor < list.length) {
            resolvePassed(list[missCursor])
            missCursor += 1
          }
          cycle += 1
          for (const note of list) {
            note.targetMs += loopPeriodMs
            note.status = 'pending'
            note.judgment = ''
          }
          missCursor = 0
          lastTarget += loopPeriodMs
        }
      }

      // 超时未按 -> Miss（音符有序，用游标线性推进，避免每帧全量扫描）
      while (missCursor < list.length && list[missCursor].targetMs < now - GOOD_MS) {
        resolvePassed(list[missCursor])
        missCursor += 1
      }

      if (!loop && now > lastTarget + 900) {
        finishGame('complete')
        return
      }
      rafId = requestAnimationFrame(frame)
    }
    rafId = requestAnimationFrame(frame)
  } finally {
    starting.value = false
  }
}

function stopGame(): void {
  if (phase.value === 'countin') {
    resetGame()
    return
  }
  if (phase.value === 'playing') finishGame('stop')
}

function judgePress(key: NoteKey): void {
  if (phase.value !== 'playing') return
  // 用按键瞬间的真实时间判定，而不是上一帧 rAF 缓存的时间
  const now = performance.now() - startPerf
  let target: JudgeNote | null = null
  let bestDiff = Number.POSITIVE_INFINITY
  for (const note of notes.value) {
    if (note.status !== 'pending' || note.note !== key) continue
    const diff = Math.abs(note.targetMs - now)
    if (diff <= GOOD_MS && diff < bestDiff) {
      target = note
      bestDiff = diff
    }
  }
  if (mode.value === 'relaxed') {
    if (target) {
      target.status = 'hit'
      target.judgment = 'hit'
      perfectCount.value += 1
      nowMs.value = now
      showFeedback('按对啦', 'c-perfect')
    }
    return
  }
  if (!target) {
    showFeedback('错音', 'c-miss')
    combo.value = 0
    return
  }
  target.status = 'hit'
  if (bestDiff <= PERFECT_MS) {
    target.judgment = 'perfect'
    perfectCount.value += 1
    score.value += 100 + Math.min(combo.value, 30) * 2
    combo.value += 1
    showFeedback('完美', 'c-perfect')
  } else {
    target.judgment = 'good'
    goodCount.value += 1
    score.value += 60 + Math.min(combo.value, 30)
    combo.value += 1
    showFeedback('不错', 'c-good')
  }
  nowMs.value = now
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
const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'

function trapFocus(event: KeyboardEvent): void {
  const root = trainerEl.value
  if (!root) return
  const items = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => !el.hasAttribute('disabled') && el.offsetParent !== null,
  )
  if (!items.length) return
  const first = items[0]
  const last = items[items.length - 1]
  const active = document.activeElement as HTMLElement | null
  if (event.shiftKey) {
    if (active === first || !active || !root.contains(active)) {
      event.preventDefault()
      last.focus()
    }
  } else if (active === last || !active || !root.contains(active)) {
    event.preventDefault()
    first.focus()
  }
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault()
    close()
    return
  }
  if (event.key === 'Tab') {
    trapFocus(event)
    return
  }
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

watch(selectedId, () => {
  resetSongConfig()
  resetGame()
})

watch(
  () => props.initialSong.id,
  () => {
    selectedId.value = props.initialSong.id
  },
)

watch([speed, mode], () => {
  if (phase.value === 'idle') resetGame()
})
watch([loopOn, loopStartBar, loopEndBar], () => {
  if (loopStartBar.value > loopEndBar.value) loopEndBar.value = loopStartBar.value
  if (loopEndBar.value < loopStartBar.value) loopStartBar.value = loopEndBar.value
  if (phase.value === 'idle') resetGame()
})

let previousFocus: HTMLElement | null = null
let previousBodyOverflow = ''

onMounted(() => {
  practiceOpen.value = true
  stopAll()
  updateViewport()
  window.addEventListener('resize', scheduleViewportUpdate)
  window.addEventListener('orientationchange', scheduleViewportUpdate)
  resetGame()
  previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
  previousBodyOverflow = document.body.style.overflow
  document.body.style.overflow = 'hidden'
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  void nextTick(() => {
    const root = trainerEl.value
    const target = root?.querySelector<HTMLElement>('.close-btn') ?? root
    target?.focus()
  })
})

onBeforeUnmount(() => {
  alive = false
  practiceOpen.value = false
  stopLoop()
  stopAll()
  try {
    if (lockedOrientation && 'orientation' in screen) {
      const orientation = screen.orientation as ScreenOrientation & { unlock?: () => void }
      if (typeof orientation.unlock === 'function') orientation.unlock()
    }
    if (enteredFullscreen && document.fullscreenElement) void document.exitFullscreen().catch(() => {})
  } catch {
    /* 忽略退出全屏 / 解锁方向的异常 */
  }
  if (feedbackTimer) window.clearTimeout(feedbackTimer)
  if (orientHintTimer) window.clearTimeout(orientHintTimer)
  if (viewportTimer) window.clearTimeout(viewportTimer)
  keyFlashTimers.forEach((timer) => window.clearTimeout(timer))
  window.removeEventListener('resize', scheduleViewportUpdate)
  window.removeEventListener('orientationchange', scheduleViewportUpdate)
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('keyup', onKeyUp)
  document.body.style.overflow = previousBodyOverflow
  previousFocus?.focus?.()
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
  padding: calc(18px + var(--safe-top)) calc(18px + var(--safe-right)) calc(18px + var(--safe-bottom))
    calc(18px + var(--safe-left));
}
.trainer {
  position: relative;
  outline: none;
  width: min(1020px, 100%);
  max-height: calc(100vh - 36px - var(--safe-top) - var(--safe-bottom));
  max-height: calc(100dvh - 36px - var(--safe-top) - var(--safe-bottom));
  overflow-y: auto;
  background: #111c1a;
  color: #f4efe4;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 20px;
  padding: 18px 20px 16px;
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.5);
}
.orient-hint {
  position: sticky;
  top: 2px;
  z-index: 20;
  width: fit-content;
  max-width: 100%;
  margin: 0 auto 6px;
  padding: 6px 14px;
  border-radius: 999px;
  background: #f5cf7a;
  color: #3d2a0a;
  font-size: 12px;
  font-weight: 700;
  text-align: center;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28);
}
.orient-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 8px 15px;
  border-radius: 999px;
  border: 1.5px solid rgba(240, 190, 95, 0.5);
  background: rgba(240, 190, 95, 0.12);
  color: #f3d18b;
  font-size: 13px;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition: background 0.15s, transform 0.15s;
}
.orient-btn:hover {
  background: rgba(240, 190, 95, 0.22);
  transform: translateY(-1px);
}
.orient-btn:active {
  transform: translateY(1px);
}
.orient-icon {
  display: inline-block;
  font-size: 14px;
  line-height: 1;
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
.options {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  align-items: center;
  margin-top: 12px;
  padding: 9px 11px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.08);
}
.opt-group {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.opt-label {
  font-size: 11.5px;
  color: #9ba99f;
  letter-spacing: 1px;
  white-space: nowrap;
}
.seg {
  display: inline-flex;
  gap: 3px;
  padding: 2px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.25);
}
.seg-btn {
  border: none;
  background: transparent;
  color: #c8d5cc;
  font-size: 12px;
  font-weight: 700;
  padding: 4px 11px;
  border-radius: 999px;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.15s, color 0.15s;
}
.seg-btn:hover:not(:disabled) {
  color: #fff;
  background: rgba(255, 255, 255, 0.1);
}
.seg-btn.active {
  background: #2f8f72;
  color: #fff;
}
.seg-btn:disabled,
.loop-toggle:disabled,
.bar-select:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.loop-toggle {
  border: 1px solid rgba(255, 255, 255, 0.22);
  background: transparent;
  color: #d6e2d9;
  font-size: 12px;
  font-weight: 700;
  padding: 5px 12px;
  border-radius: 999px;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.15s, border-color 0.15s;
}
.loop-toggle:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.1);
}
.loop-toggle.active {
  background: #b97a22;
  border-color: #d99a3a;
  color: #fff;
}
.bar-select {
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 9px;
  padding: 4px 6px;
  font-size: 12px;
  outline: none;
}
.bar-select option {
  color: #1f2a26;
}
.loop-dash {
  color: #9ba99f;
}
.loop-info {
  font-size: 11.5px;
  color: #d6c39a;
  white-space: nowrap;
}
.meta-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin: 10px 0 6px;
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
.best-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 6px;
  font-size: 12px;
  color: #b9c8be;
  margin-bottom: 8px;
}
.best-badge {
  display: inline-block;
  padding: 1px 8px;
  border-radius: 999px;
  background: rgba(240, 190, 95, 0.18);
  border: 1px solid rgba(240, 190, 95, 0.4);
  color: #f0cf8a;
  font-weight: 700;
}
.best-history-count {
  color: #8fa196;
}
.stage-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
  gap: 10px;
  align-items: stretch;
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
  height: 5px;
  background: linear-gradient(90deg, transparent, #7ac999 12%, #b9f2ce 50%, #7ac999 88%, transparent);
  box-shadow: 0 0 18px rgba(122, 201, 153, 0.55);
  z-index: 3;
}
.drop-note {
  position: absolute;
  top: 0;
  height: 46px;
  will-change: transform;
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
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  line-height: 1;
  font-size: 22px;
  font-weight: 800;
  font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
  background: #e7f1e9;
  color: #1d3b2b;
  border: 1px solid rgba(255, 255, 255, 0.35);
  box-shadow: 0 0 14px rgba(122, 201, 153, 0.35);
}
.drop-note span.hidden-label {
  color: #7b8a80;
  background: #c9d4cc;
}
.drop-sub {
  font-style: normal;
  font-family: var(--font-body);
  font-size: 9.5px;
  font-weight: 800;
  line-height: 1;
  color: #5b478c;
  opacity: 0.9;
}
.drop-note.note-p2 span { background: #e8f2fb; color: #1f4e6e; }
.drop-note.note-p3 span { background: #eeeafc; color: #423185; }
.drop-note.note-p4 span { background: #fceee5; color: #8a3a16; }
.drop-note.note-p5 span { background: #fbf1cf; color: #7a5810; }
.drop-note.note-p6 span { background: #e2f6f4; color: #145e5e; }
.drop-note.note-p7 span { background: #f9e7f1; color: #742a54; }
.sheet-pane {
  display: flex;
  flex-direction: column;
  height: var(--stage-h);
  min-width: 0;
  border-radius: 16px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 253, 247, 0.06);
  overflow: hidden;
}
.pane-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px 7px;
  font-size: 12px;
  font-weight: 700;
  color: #cdd8cf;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}
.pane-sub {
  font-size: 11px;
  font-weight: 500;
  color: #d6c39a;
}
.sheet-scroll {
  flex: 1;
  min-height: 0;
  height: 0;
  overflow-y: auto;
  padding: 8px 10px 10px;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.22) transparent;
  background: #fff8ea;
}
.sheet-scroll :deep(.bars-grid) {
  grid-template-columns: 1fr;
  gap: 7px;
}
.sheet-scroll :deep(.bar) {
  padding: 16px 7px 7px;
  min-height: 60px;
  border-radius: 11px;
}
.sheet-scroll :deep(.beat) {
  height: 48px;
}
.sheet-scroll :deep(.barnum) {
  top: 2px;
  left: 7px;
  font-size: 9.5px;
}
.sheet-scroll :deep(.note-main) {
  font-size: 20px;
}
.sheet-scroll :deep(.beat.bracket .note-main) {
  font-size: 15px;
}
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
  inset: 10px;
  z-index: 6;
  padding: 10px 12px;
  overflow-y: auto;
  background: rgba(15, 26, 23, 0.95);
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
}
.result-card h3 {
  margin: 0;
  font-size: 21px;
  letter-spacing: 2px;
}
.result-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px 20px;
  text-align: center;
}
.result-grid span {
  display: block;
  font-size: 11px;
  color: #9ba99f;
  margin-bottom: 2px;
}
.result-grid b {
  font-size: 19px;
}
.result-grid.relaxed {
  grid-template-columns: repeat(3, minmax(56px, 1fr));
}
.new-best {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 5px;
}
.new-best span {
  font-size: 11px;
  font-weight: 700;
  padding: 2px 9px;
  border-radius: 999px;
  background: rgba(240, 190, 95, 0.2);
  border: 1px solid rgba(240, 190, 95, 0.45);
  color: #f3d18b;
}
.result-tip {
  margin: 0;
  font-size: 11.5px;
  color: #9ba99f;
}
.c-perfect { color: #8be0ae; }
.c-good { color: #f0cf7a; }
.c-miss { color: #f09a86; }
.result-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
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
  min-height: 52px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(255, 255, 255, 0.08);
  color: #f4efe4;
  border-radius: 12px;
  padding: 8px 4px 7px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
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
.btn.primary:disabled {
  opacity: 0.6;
  cursor: wait;
}
.btn.done {
  background: rgba(122, 201, 153, 0.16);
  border-color: rgba(122, 201, 153, 0.5);
  color: #b9f2ce;
}
.foot-tip {
  color: #9ba99f;
  font-size: 12px;
  margin-left: auto;
}
.history-box {
  margin-top: 10px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  padding-top: 8px;
  font-size: 11.5px;
  color: #b9c8be;
}
.history-box summary {
  cursor: pointer;
  font-weight: 700;
  color: #cdd8cf;
  user-select: none;
}
.history-box ul {
  list-style: none;
  margin: 8px 0 0;
  padding: 0;
  max-height: 150px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.history-box li {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  align-items: baseline;
  padding: 5px 8px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.05);
}
.hist-time {
  color: #8fa196;
  white-space: nowrap;
}
.hist-main {
  color: #d6c39a;
  white-space: nowrap;
}
.hist-stats {
  margin-left: auto;
  color: #dfe8e1;
  font-variant-numeric: tabular-nums;
}
@media (max-width: 760px) {
  .stage-grid {
    grid-template-columns: 1fr;
  }
  .sheet-pane {
    height: 118px;
  }
  .sheet-scroll {
    height: 0;
  }
}
@media (max-width: 640px) {
  .trainer-backdrop {
    padding: calc(8px + var(--safe-top)) calc(8px + var(--safe-right)) calc(8px + var(--safe-bottom))
      calc(8px + var(--safe-left));
  }
  .trainer {
    padding: 12px 10px 10px;
    border-radius: 16px;
    max-height: calc(100vh - 16px - var(--safe-top) - var(--safe-bottom));
    max-height: calc(100dvh - 16px - var(--safe-top) - var(--safe-bottom));
  }
  .trainer-label {
    font-size: 12px;
    letter-spacing: 1px;
  }
  .hud {
    gap: 10px;
  }
  .options {
    flex-wrap: wrap;
    gap: 6px 10px;
    margin-top: 8px;
    padding: 7px 8px;
  }
  .opt-group {
    flex: none;
  }
  /* 竖屏窄屏时把 AB 循环放到速度同一行、模式单独一行，减少一排高度 */
  .options .opt-group:nth-child(2) {
    order: 2;
  }
  .options .opt-group.loop-group {
    order: 1;
  }
  .seg-btn {
    padding: 4px 8px;
    font-size: 11.5px;
  }
  .loop-toggle {
    padding: 4px 9px;
    font-size: 11.5px;
  }
  .loop-info {
    display: none;
  }
  .meta-row {
    margin: 7px 0 4px;
    gap: 5px;
    font-size: 11px;
    overflow-x: auto;
    flex-wrap: nowrap;
    scrollbar-width: none;
  }
  .meta-row::-webkit-scrollbar {
    display: none;
  }
  .meta-pill {
    flex: none;
  }
  .meta-hint {
    display: none;
  }
  .best-line {
    margin-bottom: 6px;
    font-size: 11.5px;
  }
  .pane-head {
    padding: 5px 10px 4px;
    font-size: 11px;
  }
  .sheet-pane {
    height: 104px;
  }
  .sheet-scroll {
    padding: 5px 7px 6px;
  }
  .sheet-scroll :deep(.bar) {
    padding: 15px 5px 5px;
    min-height: 52px;
  }
  .sheet-scroll :deep(.beat) {
    height: 42px;
  }
  .sheet-scroll :deep(.note-main) {
    font-size: 17px;
  }
  .sheet-scroll :deep(.beat.bracket .note-main) {
    font-size: 13px;
  }
  .pads {
    gap: 4px;
    margin-top: 8px;
  }
  .pad {
    min-height: 46px;
    padding: 5px 3px;
  }
  .pad b {
    font-size: 17px;
  }
  .trainer-foot {
    margin-top: 8px;
    gap: 8px;
  }
  .foot-tip {
    display: none;
  }
  .orient-btn {
    margin-left: auto;
    padding: 6px 12px;
    font-size: 12px;
  }
  .result-card {
    gap: 7px;
    padding: 8px;
  }
  .result-card h3 {
    font-size: 18px;
  }
  .result-grid {
    gap: 6px 16px;
  }
  .result-grid b {
    font-size: 17px;
  }
}

/* 矮屏竖屏（如小屏手机）：压缩非必要信息，让跑道、谱面和按键尽量在一屏内 */
@media (max-width: 640px) and (max-height: 720px) and (orientation: portrait) {
  .options {
    margin-top: 5px;
    padding: 5px 7px;
    gap: 4px 8px;
  }
  .seg-btn {
    padding: 4px 7px;
    font-size: 11.5px;
  }
  .loop-toggle {
    padding: 4px 8px;
    font-size: 11.5px;
  }
  .meta-row,
  .best-line {
    display: none;
  }
  .stage-grid {
    margin-top: 4px;
  }
  .pane-head {
    padding: 4px 9px 3px;
    font-size: 10.5px;
  }
  .sheet-pane {
    height: 84px;
  }
  .sheet-scroll {
    padding: 4px 6px 5px;
  }
  .sheet-scroll :deep(.bar) {
    padding: 14px 5px 5px;
    min-height: 46px;
  }
  .sheet-scroll :deep(.beat) {
    height: 36px;
  }
  .sheet-scroll :deep(.note-main) {
    font-size: 15px;
  }
  .pads {
    margin-top: 6px;
  }
  .trainer-foot {
    margin-top: 6px;
  }
  .history-box {
    display: none;
  }
}
/* 手机横屏节奏练习：横向空间更大，压缩纵向高度，跑道与谱面并排，按键排成一行 */
@media (orientation: landscape) and (max-height: 540px) {
  .trainer-backdrop {
    padding: calc(4px + var(--safe-top)) calc(8px + var(--safe-right)) calc(4px + var(--safe-bottom))
      calc(8px + var(--safe-left));
    align-items: stretch;
  }
  .trainer {
    width: min(1100px, 100%);
    height: 100%;
    max-height: none;
    margin: 0 auto;
    padding: 6px 11px 5px;
    border-radius: 14px;
  }
  .trainer-head {
    gap: 8px;
    flex-wrap: nowrap;
  }
  .head-left {
    flex: 1 1 200px;
    min-width: 0;
    gap: 6px;
  }
  .trainer-label {
    font-size: 11px;
    letter-spacing: 1px;
  }
  .song-select {
    min-width: 120px;
    padding: 4px 8px;
    border-radius: 8px;
    font-size: 12.5px;
  }
  .hud {
    gap: 10px;
  }
  .hud-item {
    min-width: 36px;
  }
  .hud-item span {
    font-size: 9px;
  }
  .hud-item b {
    font-size: 14px;
  }
  .close-btn {
    width: 30px;
    height: 30px;
    font-size: 13px;
  }
  .options {
    flex-wrap: nowrap;
    overflow-x: auto;
    margin-top: 5px;
    padding: 4px 8px;
    gap: 6px 10px;
    border-radius: 10px;
    scrollbar-width: none;
  }
  .options::-webkit-scrollbar {
    display: none;
  }
  .opt-group {
    flex: none;
    gap: 4px;
  }
  .opt-label {
    font-size: 10.5px;
  }
  .seg-btn {
    padding: 3px 8px;
    font-size: 11px;
  }
  .loop-toggle {
    padding: 3px 9px;
    font-size: 11px;
  }
  .bar-select {
    padding: 2px 5px;
    font-size: 11px;
  }
  .loop-info {
    font-size: 10.5px;
  }
  .meta-row {
    display: none;
  }
  .best-line {
    margin: 3px 0 4px;
    font-size: 11px;
    gap: 2px 5px;
  }
  .best-badge {
    padding: 0 7px;
  }
  .stage-grid {
    gap: 7px;
    flex: none;
  }
  .pane-head {
    padding: 4px 9px 3px;
    font-size: 10.5px;
  }
  .sheet-scroll {
    padding: 5px 7px 6px;
  }
  .sheet-scroll :deep(.bar) {
    padding: 15px 5px 5px;
    min-height: 50px;
  }
  .sheet-scroll :deep(.beat) {
    height: 40px;
  }
  .sheet-scroll :deep(.note-main) {
    font-size: 16px;
  }
  .sheet-scroll :deep(.beat.bracket .note-main) {
    font-size: 12px;
  }
  .pads {
    gap: 5px;
    margin-top: 6px;
  }
  .pad {
    min-height: 40px;
    padding: 4px 3px;
    border-radius: 10px;
    flex-direction: row;
    gap: 5px;
  }
  .pad b {
    font-size: 17px;
  }
  .pad span {
    font-size: 10.5px;
  }
  .trainer-foot {
    margin-top: 6px;
    gap: 8px;
  }
  .btn {
    padding: 6px 15px;
    font-size: 12.5px;
  }
  .foot-tip {
    display: none;
  }
  .orient-btn {
    margin-left: auto;
    padding: 5px 12px;
    font-size: 12px;
  }
  .history-box {
    display: none;
  }
  .count-in .count-num {
    font-size: 52px;
  }
  .count-text {
    font-size: 12px;
    margin-top: 6px;
  }
  .feedback {
    font-size: 24px;
  }
  .result-card {
    position: fixed;
    inset: auto;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    z-index: 30;
    width: min(600px, calc(100vw - 32px));
    max-height: calc(100dvh - 24px);
    padding: 10px 16px;
    gap: 7px;
    box-shadow: 0 18px 50px rgba(0, 0, 0, 0.55);
  }
  .result-card h3 {
    font-size: 17px;
  }
  .result-grid {
    gap: 6px 18px;
  }
  .result-grid b {
    font-size: 16px;
  }
  .result-actions {
    gap: 6px;
  }
  .result-tip {
    font-size: 10.5px;
  }
}
@media (orientation: landscape) and (max-height: 360px) {
  .best-line {
    display: none;
  }
  .pane-head {
    display: none;
  }
  .options {
    margin-top: 3px;
  }
  .pads {
    margin-top: 4px;
  }
  .trainer-foot {
    margin-top: 4px;
  }
}
</style>
