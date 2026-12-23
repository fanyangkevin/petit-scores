import { ref, watch } from 'vue'
import type { Notation } from '../lib/sheet'

const NOTATION_KEY = 'petit-scores:notation'
const SPEED_KEY = 'petit-scores:playback-speed'

function hasStorage(): boolean {
  return typeof window !== 'undefined' && typeof localStorage !== 'undefined'
}

function readNotation(): Notation {
  try {
    if (!hasStorage()) return 'letter'
    return localStorage.getItem(NOTATION_KEY) === 'digit' ? 'digit' : 'letter'
  } catch {
    return 'letter'
  }
}

/** 全局键位显示偏好（字母 / 数字），跨卡片同步并持久化到 localStorage */
export const notation = ref<Notation>(readNotation())

watch(notation, (value) => {
  try {
    if (!hasStorage()) return
    localStorage.setItem(NOTATION_KEY, value)
  } catch {
    /* 隐私模式等场景忽略存储失败 */
  }
})

export function toggleNotation(): void {
  notation.value = notation.value === 'digit' ? 'letter' : 'digit'
}

export const PLAYBACK_SPEED_MIN = 0.5
export const PLAYBACK_SPEED_MAX = 2
export const PLAYBACK_SPEED_STEP = 0.25

export function normalizePlaybackSpeed(value: unknown): number {
  const n = Number(value)
  if (!Number.isFinite(n)) return 1
  const clamped = Math.min(PLAYBACK_SPEED_MAX, Math.max(PLAYBACK_SPEED_MIN, n))
  return Number((Math.round(clamped / PLAYBACK_SPEED_STEP) * PLAYBACK_SPEED_STEP).toFixed(2))
}

function readPlaybackSpeed(): number {
  try {
    if (!hasStorage()) return 1
    const raw = localStorage.getItem(SPEED_KEY)
    return raw === null ? 1 : normalizePlaybackSpeed(raw)
  } catch {
    return 1
  }
}

/** 全局播曲倍速偏好，跨卡片同步并持久化到 localStorage */
export const playbackSpeed = ref<number>(readPlaybackSpeed())

watch(playbackSpeed, (value) => {
  const normalized = normalizePlaybackSpeed(value)
  if (normalized !== value) {
    playbackSpeed.value = normalized
    return
  }
  try {
    if (!hasStorage()) return
    localStorage.setItem(SPEED_KEY, String(normalized))
  } catch {
    /* 隐私模式等场景忽略存储失败 */
  }
})
