#!/usr/bin/env node
// 根据 songs.json 预生成拼音检索索引（全拼 / 首字母 / 曲名逐字读音），供搜索与高亮使用
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { pinyin } from 'pinyin-pro'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const songsFile = resolve(root, 'src/data/songs.json')
const outFile = resolve(root, 'src/data/pinyin.json')

const songs = JSON.parse(readFileSync(songsFile, 'utf8'))
const compact = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, '')
const toArray = (text) => Array.from(text)

const songsOut = {}
for (const song of songs) {
  const titleChars = toArray(song.title)
  const pyArr = pinyin(song.title, { toneType: 'none', type: 'array' })
  const initArr = pinyin(song.title, { toneType: 'none', pattern: 'first', type: 'array' })
  const chars = titleChars.map((ch, index) => [
    (pyArr[index] ?? ch).toLowerCase(),
    (initArr[index] ?? ch).toLowerCase(),
  ])

  const searchable = [song.title, song.subtitle ?? '', song.credit ?? '', (song.tags ?? []).join(' ')].join(' ')
  const py = compact(pinyin(searchable, { toneType: 'none' }))
  const init = compact(pinyin(searchable, { toneType: 'none', pattern: 'first' }))

  songsOut[song.id] = { py, init, t: chars }
}

const json = JSON.stringify({ version: 1, songs: songsOut })
writeFileSync(outFile, json + '\n')
console.log(`已生成拼音索引：${Object.keys(songsOut).length} 首，${(json.length / 1024).toFixed(1)} KB`)
