#!/usr/bin/env node
// 曲库数据校验：结构性错误直接失败，可疑数据仅告警（便于后续人工修订）
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const file = resolve(root, 'src/data/songs.json')

const errors = []
const warnings = []
const err = (song, msg) => errors.push(`[${song}] ${msg}`)
const warn = (song, msg) => warnings.push(`[${song}] ${msg}`)

let songs
try {
  songs = JSON.parse(readFileSync(file, 'utf8'))
} catch (e) {
  console.error('无法读取 songs.json:', e.message)
  process.exit(1)
}
if (!Array.isArray(songs)) {
  console.error('songs.json 顶层应为数组')
  process.exit(1)
}

const VALID_CHARS = /^[ASDFJKL0\-\[\]\|\s]+$/
const BRACKET_CHARS = /^[ASDFJKL0\-]+$/
const seenIds = new Set()
const seenTitles = new Set()
const bpmOutliers = []
const longBracketSongs = new Map()

for (const song of songs) {
  const name = song?.title || song?.id || '(未命名)'
  for (const field of ['id', 'title', 'instrument', 'rows']) {
    if (song[field] === undefined || song[field] === null || song[field] === '') err(name, `缺少字段 ${field}`)
  }
  if (!['recorder', 'guitar'].includes(song.instrument)) err(name, `instrument 非法: ${song.instrument}`)
  if (seenIds.has(song.id)) err(name, `重复 id: ${song.id}`)
  seenIds.add(song.id)

  const titleKey = `${song.instrument}|${song.title}`
  if (seenTitles.has(titleKey)) warn(name, '同乐器下存在同名曲谱')
  seenTitles.add(titleKey)

  if (!Number.isFinite(song.bpm) || song.bpm <= 0) err(name, `bpm 非法: ${song.bpm}`)
  else if (song.bpm > 200 || song.bpm < 60) {
    bpmOutliers.push(`${song.title}(${song.bpm})`)
    warn(name, `bpm 超出常见范围: ${song.bpm}`)
  }
  if (![1, 2, 3].includes(song.difficulty)) warn(name, `difficulty 非 1–3: ${song.difficulty}`)
  if (!song.credit) warn(name, '缺少创作者 credit')

  if (!Array.isArray(song.rows)) {
    err(name, 'rows 不是数组')
    continue
  }
  const text = song.rows.join(' ')
  if (!VALID_CHARS.test(text)) err(name, '谱面包含非法字符')
  if (!/[ASDFJKL]/.test(text)) warn(name, '谱面没有任何音符')

  for (const m of text.matchAll(/\[([^\]]*)\]/g)) {
    const inner = m[1]
    if (!inner) err(name, '存在空括号 []')
    else if (!BRACKET_CHARS.test(inner)) err(name, `括号内含非法记号: [${inner}]`)
    else if (inner.length > 4) {
      const prev = longBracketSongs.get(song.title) ?? { count: 0, max: 0 }
      prev.count += 1
      prev.max = Math.max(prev.max, inner.length)
      longBracketSongs.set(song.title, prev)
      warn(name, `括号等分超过 4 格: [${inner.slice(0, 16)}${inner.length > 16 ? '…' : ''}] (${inner.length} 等分)`)
    }
  }

  const barCount = text.split('|').filter((part) => part.trim()).length
  if (song.bars !== barCount) err(name, `bars 字段(${song.bars})与实际小节数(${barCount})不一致`)
}

console.log(`共校验 ${songs.length} 首曲谱`)

// 拼音检索索引与曲库保持同步检查（不会阻塞构建，提示重新生成即可）
try {
  const pinyinFile = resolve(root, 'src/data/pinyin.json')
  const pinyinIndex = JSON.parse(readFileSync(pinyinFile, 'utf8'))
  const indexed = new Set(Object.keys(pinyinIndex.songs ?? {}))
  const missing = songs.filter((song) => !indexed.has(song.id))
  if (missing.length) {
    console.log(`\n⚠ ${missing.length} 首曲目缺少拼音索引，请运行 npm run gen:pinyin（如：${missing.slice(0, 3).map((s) => s.title).join('、')}）`)
  }
} catch {
  console.log('\n⚠ 未找到可用的拼音索引 src/data/pinyin.json，请运行 npm run gen:pinyin')
}
if (longBracketSongs.size) {
  console.log(`\n⚠ ${longBracketSongs.size} 首歌存在 >4 等分的括号拍（页面已做网格化兜底渲染）：`)
  for (const [title, info] of longBracketSongs) console.log(`  - ${title}: ${info.count} 处，最大 ${info.max} 等分`)
}
if (bpmOutliers.length) console.log(`\n⚠ BPM 超出 60–200 的曲目 ${bpmOutliers.length} 首：${bpmOutliers.join('、')}`)
if (warnings.length) console.log(`\n告警 ${warnings.length} 条（不影响构建）`)
if (errors.length) {
  console.error(`\n✖ 发现 ${errors.length} 个数据错误：`)
  for (const e of errors) console.error('  ' + e)
  process.exit(1)
}
console.log('\n✔ 无结构性错误')
