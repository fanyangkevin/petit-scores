import type { BarLayout, BeatLayout, NoteEvent } from '../types/song'
import { DIGITS, GUITAR_CHORDS, NOTE_KEYS, SOLFEGE, type NoteKey } from './constants'

/**
 * 解析谱面记号：
 * - 每个以空白分隔的记号占 1 拍；
 * - `[..]` 把 1 拍平分给括号里的记号；
 * - `-` 延长上一个音，可以跨小节（小节线不会中断延音）；
 * - `0` 休止并中断延音。
 */
export function parseSheetData(rows: string[]): { events: NoteEvent[]; totalBeats: number } {
  const tokens = rows.join(' ').split(/\s+/).filter(Boolean)
  const events: NoteEvent[] = []
  let beatCursor = 0
  let held: NoteEvent | null = null

  for (const token of tokens) {
    if (token === '|') continue

    const isBracket = token.length > 1 && token.startsWith('[') && token.endsWith(']')
    const symbols = isBracket ? Array.from(token.slice(1, -1)) : [token]
    const stepLength = 1 / (symbols.length || 1)

    for (const symbol of symbols) {
      if (symbol === '-') {
        if (held) held.dur += stepLength
      } else if (symbol === '0') {
        held = null
      } else if ('ASDFJKL'.includes(symbol)) {
        const event: NoteEvent = { note: symbol, start: beatCursor, dur: stepLength }
        events.push(event)
        held = event
      }
      beatCursor += stepLength
    }
  }

  return { events, totalBeats: beatCursor }
}

/** 把整首谱面按 `|` 拆成小节，每个小节是若干 1 拍的记号 */
export function parseBarsFlat(rows: string[]): string[][] {
  const tokens = rows.join(' ').split(/\s+/).filter(Boolean)
  const bars: string[][] = []
  let current: string[] = []

  for (const token of tokens) {
    if (token === '|') {
      if (current.length) {
        bars.push(current)
        current = []
      }
    } else {
      current.push(token)
    }
  }
  if (current.length) bars.push(current)
  return bars
}

/** 生成渲染用的小节布局（包含每个拍在全曲中的起始拍数） */
export function buildBarLayout(rows: string[]): BarLayout[] {
  let cursor = 0
  return parseBarsFlat(rows).map((barTokens) => {
    const beats: BeatLayout[] = barTokens.map((tk) => {
      const isBracket = tk.length > 1 && tk.startsWith('[') && tk.endsWith(']')
      const syms = isBracket ? Array.from(tk.slice(1, -1)) : [tk]
      const beat: BeatLayout = { tk, syms, start: cursor }
      cursor += 1
      return beat
    })
    return { beats, wrap: barTokens.length > 8 }
  })
}

/** 每个小节的起始拍与拍数（AB 循环框选小节、定位谱面用） */
const barRangeCache = new WeakMap<string[], { start: number; beats: number }[]>()

export function getBarRanges(rows: string[]): { start: number; beats: number }[] {
  const cached = barRangeCache.get(rows)
  if (cached) return cached
  const ranges = buildBarLayout(rows).map((bar) => ({
    start: bar.beats[0]?.start ?? 0,
    beats: bar.beats.length,
  }))
  barRangeCache.set(rows, ranges)
  return ranges
}

/** 把一个拍拆成若干等分单元（用于渲染和播放高亮） */
export function beatUnits(beat: BeatLayout): { sym: string; start: number; dur: number }[] {
  const n = beat.syms.length
  return beat.syms.map((sym, index) => ({
    sym,
    start: beat.start + index / n,
    dur: 1 / n,
  }))
}


export interface UnitRender {
  sym: string
  start: number
  dur: number
  unitClass: string
  noteClass: string
  primary: string
  secondary: string
  secondaryClass: string
  title: string
  key: string
  hold: boolean
  rest: boolean
}

export interface BeatRender {
  no: number
  beatClass: string
  /** 超过 4 等分的括号拍，渲染时独占一行并网格化展示，避免挤在一格内重叠 */
  long: boolean
  units: UnitRender[]
}

export interface BarRender {
  beats: BeatRender[]
  wrap: boolean
}

export type Notation = 'letter' | 'digit'

const renderCache = new WeakMap<string[], Map<string, BarRender[]>>()

function isNoteKey(ch: string): ch is NoteKey {
  return (NOTE_KEYS as readonly string[]).includes(ch)
}

function noteIndex(ch: string): number {
  return (NOTE_KEYS as readonly string[]).indexOf(ch as NoteKey)
}

function renderBeat(beat: BeatLayout, beatNo: number, guitar: boolean, digitMode: boolean): BeatRender {
  const syms = beat.syms
  const long = syms.length > 4
  const beatClasses: string[] = []
  if (syms.length > 1) {
    beatClasses.push('bracket', `n${syms.length}`)
    if (long) beatClasses.push('long')
    if (guitar) beatClasses.push('g-beat')
  } else {
    const sym = syms[0]
    if (sym === '-') beatClasses.push('hold')
    else if (sym === '0') beatClasses.push('rest')
    else if (isNoteKey(sym)) beatClasses.push('single', `p${noteIndex(sym) + 1}`)
  }

  const n = beat.syms.length
  const units: UnitRender[] = syms.map((sym, index) => {
    const unit = { sym, start: beat.start + index / n, dur: 1 / n }
    const unitClasses: string[] = []
    let noteClass = ''
    let primary = ''
    let secondary = ''
    let secondaryClass = ''
    let title = ''
    let key = ''
    const hold = sym === '-'
    const rest = sym === '0'
    if (hold) {
      unitClasses.push('hold-unit')
      title = '延音：保持上一个音，不重新按键'
    } else if (rest) {
      unitClasses.push('rest-unit')
      title = '休止：不发声'
    } else if (isNoteKey(sym)) {
      const idx = noteIndex(sym)
      const digit = DIGITS[idx]
      noteClass = `p${idx + 1}`
      if (guitar) unitClasses.push('g-beat')
      unitClasses.push('note-unit')
      key = sym
      if (guitar) {
        // 吉他谱在「按键优先」与「和弦名称优先」两种视图间切换，不显示数字简谱
        const chord = GUITAR_CHORDS[sym]
        if (digitMode) {
          primary = chord
          noteClass = 'gchord'
          secondary = sym
        } else {
          primary = sym
          secondary = chord
          secondaryClass = 'gchord'
        }
        title = `按 ${sym} → 和弦 ${chord}（点击试听）`
      } else {
        primary = digitMode ? digit : sym
        secondary = digitMode ? sym : digit
        title = digitMode
          ? `按 ${digit}（${sym} · ${SOLFEGE[idx]}）`
          : `按 ${sym}（${digit} · ${SOLFEGE[idx]}）`
      }
    } else {
      primary = sym
    }
    return {
      ...unit,
      unitClass: unitClasses.join(' '),
      noteClass,
      primary,
      secondary,
      secondaryClass,
      title,
      key,
      hold,
      rest,
    }
  })

  return { no: beatNo, beatClass: beatClasses.join(' '), long, units }
}

/** 预计算小节渲染模型（按曲目 rows 缓存，重复展开或切换键位时无需重新解析） */
export function buildRenderBars(rows: string[], instrument: string, notation: Notation = 'letter'): BarRender[] {
  let byKey = renderCache.get(rows)
  if (!byKey) {
    byKey = new Map()
    renderCache.set(rows, byKey)
  }
  const cacheKey = `${instrument}:${notation}`
  const cached = byKey.get(cacheKey)
  if (cached) return cached

  const guitar = instrument === 'guitar'
  const digitMode = notation === 'digit'
  const bars: BarRender[] = buildBarLayout(rows).map((bar) => ({
    wrap: bar.wrap,
    beats: bar.beats.map((beat, index) => renderBeat(beat, index + 1, guitar, digitMode)),
  }))
  byKey.set(cacheKey, bars)
  return bars
}
