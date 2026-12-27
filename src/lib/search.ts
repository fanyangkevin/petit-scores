import pinyinData from '../data/pinyin.json'
import type { Song } from '../types/song'

export interface PinyinEntry {
  /** 曲名、副标题、创作者、标签拼接后的全拼（仅保留 a-z0-9） */
  py: string
  /** 同上内容的拼音首字母（仅保留 a-z0-9） */
  init: string
  /** 曲名逐字读音：[全拼, 首字母]，与 Array.from(title) 一一对应 */
  t: [string, string][]
}

const entries = (pinyinData as unknown as { version: number; songs: Record<string, PinyinEntry> }).songs

export function getPinyinEntry(songId: string): PinyinEntry | undefined {
  return entries[songId]
}

export function titlePinyin(songId: string): [string, string][] | undefined {
  return entries[songId]?.t
}

/** 把搜索框文本拆成小写关键词（空格分隔，多关键词取交集） */
export function tokenize(query: string): string[] {
  return query.trim().toLowerCase().split(/\s+/).filter(Boolean)
}

function compact(text: string): string {
  return text.replace(/[^a-z0-9]/g, '')
}

// 简写别名：hy 也按 huahai（花海）参与拼音 / 首字母匹配
const QUERY_ALIASES: Record<string, string[]> = { hy: ['huahai'] }

function pinyinVariants(token: string): string[] {
  return [token, ...(QUERY_ALIASES[token] ?? [])]
}

/**
 * 判断曲目是否匹配全部关键词：
 * - 中文 / 英文直接按原文匹配；
 * - 拉丁字母关键词同时匹配预生成的全拼与首字母（如 huahai / hh → 花海）。
 */
export function matchesSong(song: Song, tokens: string[]): boolean {
  if (!tokens.length) return true
  const raw =
    `${song.title} ${song.subtitle} ${song.credit ?? ''} ${song.tags.join(' ')} ${song.notes}`.toLowerCase()
  const entry = entries[song.id]
  return tokens.every((token) => {
    if (raw.includes(token)) return true
    if (!entry) return false
    return pinyinVariants(token).some((variant) => {
      const letters = compact(variant)
      if (!letters || !/[a-z]/.test(letters)) return false
      return entry.py.includes(letters) || entry.init.includes(letters)
    })
  })
}

export interface HighlightSegment {
  text: string
  hit: boolean
}

/**
 * 把文本切分为高亮片段：优先原文子串匹配；若提供曲名逐字读音，也支持拼音 / 首字母命中时高亮对应汉字。
 */
export function highlightText(
  text: string,
  tokens: string[],
  titleChars?: [string, string][],
): HighlightSegment[] {
  if (!tokens.length || !text) return [{ text, hit: false }]
  const chars = Array.from(text)
  const hit = new Array<boolean>(chars.length).fill(false)
  const lowerChars = chars.map((ch) => ch.toLowerCase())
  let anyHit = false

  for (const token of tokens) {
    const tokenChars = Array.from(token)
    if (!tokenChars.length) continue
    let from = 0
    while (from <= lowerChars.length - tokenChars.length) {
      let matched = true
      for (let k = 0; k < tokenChars.length; k += 1) {
        if (lowerChars[from + k] !== tokenChars[k]) {
          matched = false
          break
        }
      }
      if (matched) {
        for (let k = 0; k < tokenChars.length; k += 1) hit[from + k] = true
        anyHit = true
        from += tokenChars.length
      } else {
        from += 1
      }
    }
  }

  if (titleChars && titleChars.length === chars.length) {
    const pyChars: string[] = []
    const pyMap: number[] = []
    const initChars: string[] = []
    const initMap: number[] = []
    titleChars.forEach(([py, init], index) => {
      for (const ch of py) {
        if (/[a-z0-9]/.test(ch)) {
          pyChars.push(ch)
          pyMap.push(index)
        }
      }
      for (const ch of init) {
        if (/[a-z0-9]/.test(ch)) {
          initChars.push(ch)
          initMap.push(index)
        }
      }
    })
    const pyStr = pyChars.join('')
    const initStr = initChars.join('')

    for (const token of tokens) {
      if (/[\u4e00-\u9fff]/.test(token)) continue
      for (const variant of pinyinVariants(token)) {
        const letters = compact(variant)
        if (!letters) continue
        const sources: [string, number[]][] = [
          [pyStr, pyMap],
          [initStr, initMap],
        ]
        for (const [source, map] of sources) {
          let from = 0
          while (from < source.length) {
            const at = source.indexOf(letters, from)
            if (at < 0) break
            const startChar = map[at]
            const endChar = map[at + letters.length - 1]
            if (startChar !== undefined && endChar !== undefined) {
              for (let k = startChar; k <= endChar; k += 1) hit[k] = true
              anyHit = true
            }
            from = at + 1
          }
        }
      }
    }
  }

  if (!anyHit) return [{ text, hit: false }]

  const segments: HighlightSegment[] = []
  for (let i = 0; i < chars.length; i += 1) {
    const last = segments[segments.length - 1]
    if (last && last.hit === hit[i]) last.text += chars[i]
    else segments.push({ text: chars[i], hit: hit[i] })
  }
  return segments
}


function queryScore(song: Song, tokens: string[]): number {
  const title = song.title.toLowerCase()
  const credit = (song.credit ?? '').toLowerCase()
  const subtitle = song.subtitle.toLowerCase()
  const joined = tokens.join(' ')
  const entry = entries[song.id]
  let score = 0

  // 曲名优先：完全一致 > 前缀命中 > 包含全部词
  if (title === joined) score += 1000
  else if (title.startsWith(joined)) score += 650
  else if (tokens.every((token) => title.includes(token))) score += 420
  else if (tokens.some((token) => title.includes(token))) score += 180

  // 拼音全拼 / 首字母命中
  if (entry) {
    const letters = compact(joined)
    if (letters) {
      const aliasHit = tokens.some((token) =>
        pinyinVariants(token).some((variant) => compact(variant) === entry.init || compact(variant) === entry.py),
      )
      if (aliasHit) score += 520
      else if (entry.init.startsWith(letters) || entry.py.startsWith(letters)) score += 300
    }
  }

  if (credit && tokens.some((token) => credit.includes(token))) score += 130
  if (subtitle && tokens.every((token) => subtitle.includes(token))) score += 90
  if (tokens.some((token) => song.tags.some((tag) => tag.toLowerCase().includes(token)))) score += 60
  // 同分时短曲名稍微靠前
  score -= Math.min(title.length, 40) * 0.5
  return score
}

/** 全站搜索：在所有曲谱中按相关度排序返回匹配项 */
export function searchSongs(songs: Song[], query: string): Song[] {
  const tokens = tokenize(query)
  if (!tokens.length) return []
  const matched = songs.filter((song) => matchesSong(song, tokens))
  return matched
    .map((song) => ({ song, score: queryScore(song, tokens) }))
    .sort((a, b) => b.score - a.score || a.song.title.localeCompare(b.song.title, 'zh-Hans-CN'))
    .map((item) => item.song)
}
