import type { NoteEvent } from '../types/song'
import { NOTE_KEYS } from './constants'
import { parseSheetData } from './sheet'

export type PracticeMode = 'standard' | 'relaxed' | 'blind' | 'single'
export type PracticeSpeed = 0.5 | 0.75 | 1

export const SPEED_OPTIONS: PracticeSpeed[] = [0.5, 0.75, 1]

export const MODE_OPTIONS: { value: PracticeMode; label: string; title: string }[] = [
  { value: 'standard', label: '标准', title: '完整判定与计分' },
  { value: 'relaxed', label: '只提示', title: '去掉判定：错过不扣分，不计分' },
  { value: 'blind', label: '隐藏键位', title: '遮住跑道、按键与谱面上的键位提示' },
  { value: 'single', label: '只显当前', title: '跑道上只显示当前要按的音' },
]

export const MODE_LABEL: Record<PracticeMode, string> = {
  standard: '标准',
  relaxed: '只提示',
  blind: '隐藏键位',
  single: '只显当前',
}

export interface PracticeRecord {
  at: number
  songId: string
  score: number
  maxCombo: number
  /** 标准模式准确率（0–100）；只提示模式为 null，不计入最佳成绩 */
  accuracy: number | null
  perfect: number
  good: number
  miss: number
  total: number
  speed: PracticeSpeed
  mode: PracticeMode
  loop: boolean
  durationMs: number
}

export interface SongBest {
  score: number
  combo: number
  accuracy: number | null
  lastAt: number
}

export interface ProfileState {
  favorites: string[]
  learned: string[]
  bests: Record<string, SongBest>
  records: PracticeRecord[]
}

export interface NewBestFlags {
  score: boolean
  combo: boolean
  accuracy: boolean
}

export const PROFILE_KEY = 'petit-scores:profile:v1'
export const MAX_RECORDS = 200

export function createEmptyProfile(): ProfileState {
  return { favorites: [], learned: [], bests: {}, records: [] }
}

export function isSameLocalDay(a: number, b: number): boolean {
  const da = new Date(a)
  const db = new Date(b)
  return (
    da.getFullYear() === db.getFullYear() &&
    da.getMonth() === db.getMonth() &&
    da.getDate() === db.getDate()
  )
}

export function calcAccuracy(perfect: number, good: number, miss: number): number | null {
  const total = perfect + good + miss
  if (!total) return null
  return Math.round((perfect * 100 + good * 60) / total)
}

/** 过滤出指定小节范围（以拍计）的音符，并按速度换算每个音的落下时间 */
export function buildPracticeNotes(
  rows: string[],
  bpm: number,
  speed: PracticeSpeed | number,
  range?: { startBeat: number; endBeat: number },
): (NoteEvent & { sheetStart: number; targetMs: number })[] {
  const { events } = parseSheetData(rows)
  const beatMs = 60000 / (bpm || 100) / (speed || 1)
  const startBeat = range?.startBeat ?? 0
  return events
    .filter((ev) => (NOTE_KEYS as readonly string[]).includes(ev.note))
    .filter(
      (ev) =>
        !range || (ev.start >= range.startBeat - 1e-6 && ev.start < range.endBeat - 1e-6),
    )
    .map((ev) => ({
      note: ev.note,
      dur: ev.dur,
      start: ev.start - startBeat,
      sheetStart: ev.start,
      targetMs: (ev.start - startBeat) * beatMs,
    }))
}

export function sanitizeProfile(input: unknown): ProfileState {
  const empty = createEmptyProfile()
  if (!input || typeof input !== 'object') return empty
  const data = input as Partial<ProfileState>
  const stringList = (value: unknown): string[] =>
    Array.isArray(value)
      ? Array.from(new Set(value.filter((item): item is string => typeof item === 'string' && !!item)))
      : []

  const bests: Record<string, SongBest> = {}
  if (data.bests && typeof data.bests === 'object') {
    for (const [id, raw] of Object.entries(data.bests)) {
      if (!raw || typeof raw !== 'object') continue
      const b = raw as Partial<SongBest>
      if (typeof b.score !== 'number' || typeof b.combo !== 'number') continue
      bests[id] = {
        score: Math.max(0, Math.round(b.score)),
        combo: Math.max(0, Math.round(b.combo)),
        accuracy:
          typeof b.accuracy === 'number' && Number.isFinite(b.accuracy)
            ? Math.max(0, Math.min(100, Math.round(b.accuracy)))
            : null,
        lastAt: typeof b.lastAt === 'number' && Number.isFinite(b.lastAt) ? b.lastAt : 0,
      }
    }
  }

  const records: PracticeRecord[] = []
  const modes: PracticeMode[] = ['standard', 'relaxed', 'blind', 'single']
  const speeds: PracticeSpeed[] = [0.5, 0.75, 1]
  const count = (value: unknown): number =>
    typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0
  if (Array.isArray(data.records)) {
    for (const raw of data.records) {
      if (!raw || typeof raw !== 'object') continue
      const r = raw as Partial<PracticeRecord>
      if (typeof r.songId !== 'string' || typeof r.at !== 'number' || !Number.isFinite(r.at)) continue
      if (typeof r.score !== 'number' || typeof r.maxCombo !== 'number') continue
      records.push({
        at: r.at,
        songId: r.songId,
        score: count(r.score),
        maxCombo: count(r.maxCombo),
        accuracy:
          typeof r.accuracy === 'number' && Number.isFinite(r.accuracy)
            ? Math.max(0, Math.min(100, Math.round(r.accuracy)))
            : null,
        perfect: count(r.perfect),
        good: count(r.good),
        miss: count(r.miss),
        total: count(r.total),
        speed: speeds.includes(r.speed as PracticeSpeed) ? (r.speed as PracticeSpeed) : 1,
        mode: modes.includes(r.mode as PracticeMode) ? (r.mode as PracticeMode) : 'standard',
        loop: r.loop === true,
        durationMs: count(r.durationMs),
      })
      if (records.length >= MAX_RECORDS) break
    }
  }

  return { favorites: stringList(data.favorites), learned: stringList(data.learned), bests, records }
}

/** 写入一条练习记录；只有标准判定、非 AB 循环的记录才更新最佳成绩 */
export function addPracticeRecord(state: ProfileState, record: PracticeRecord): NewBestFlags {
  state.records.unshift(record)
  if (state.records.length > MAX_RECORDS) state.records.length = MAX_RECORDS

  const flags: NewBestFlags = { score: false, combo: false, accuracy: false }
  if (record.accuracy === null || record.mode === 'relaxed' || record.loop) return flags

  const prev = state.bests[record.songId]
  if (!prev) {
    state.bests[record.songId] = {
      score: record.score,
      combo: record.maxCombo,
      accuracy: record.accuracy,
      lastAt: record.at,
    }
    flags.score = record.score > 0
    flags.combo = record.maxCombo > 0
    flags.accuracy = record.accuracy > 0
    return flags
  }
  if (record.score > prev.score) {
    prev.score = record.score
    flags.score = true
  }
  if (record.maxCombo > prev.combo) {
    prev.combo = record.maxCombo
    flags.combo = true
  }
  if (prev.accuracy === null || record.accuracy > prev.accuracy) {
    prev.accuracy = record.accuracy
    flags.accuracy = true
  }
  prev.lastAt = Math.max(prev.lastAt, record.at)
  return flags
}

export function recordsForSong(records: PracticeRecord[], songId: string): PracticeRecord[] {
  return records.filter((record) => record.songId === songId)
}

/** 最近练习：按最近时间保留每首曲子的最后一次记录 */
export function recentUniqueRecords(records: PracticeRecord[], limit = 8): PracticeRecord[] {
  const seen = new Set<string>()
  const out: PracticeRecord[] = []
  for (const record of records) {
    if (seen.has(record.songId)) continue
    seen.add(record.songId)
    out.push(record)
    if (out.length >= limit) break
  }
  return out
}

export function summarizeToday(
  records: PracticeRecord[],
  now = Date.now(),
): { count: number; songCount: number; bestAccuracy: number | null } {
  const today = records.filter((record) => isSameLocalDay(record.at, now))
  const songs = new Set(today.map((record) => record.songId))
  let bestAccuracy: number | null = null
  for (const record of today) {
    if (record.accuracy === null) continue
    bestAccuracy = bestAccuracy === null ? record.accuracy : Math.max(bestAccuracy, record.accuracy)
  }
  return { count: today.length, songCount: songs.size, bestAccuracy }
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export function formatRecordTime(ts: number, now = Date.now()): string {
  const d = new Date(ts)
  const n = new Date(now)
  const dayStart = (date: Date): number =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  const diffDays = Math.round((dayStart(d) - dayStart(n)) / 86400000)
  const hm = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
  if (diffDays === 0) return `今天 ${hm}`
  if (diffDays === -1) return `昨天 ${hm}`
  if (d.getFullYear() === n.getFullYear()) return `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${hm}`
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${hm}`
}
