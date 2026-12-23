import songsJson from '../data/songs.json'
import type { Instrument, Song } from '../types/song'
import { FOLDER_LABEL, FOLDER_ORDER, TOP_KICKER, TOP_ORDER, type TopFolder } from '../lib/constants'

export const SONGS = songsJson as unknown as Song[]

export interface FolderGroup {
  top: TopFolder
  sub: string
  folder: string
  name: string
  count: number
  songs: Song[]
}

// 模块加载时一次性按乐器 / 分类建索引，避免各视图重复全量 filter
const byInstrument: Record<Instrument, Song[]> = { recorder: [], guitar: [] }
const byInstrumentFolder = new Map<string, Song[]>()
const byId = new Map<string, Song>()

for (const song of SONGS) {
  ;(byInstrument[song.instrument] ??= []).push(song)
  const key = `${song.instrument}:${song.folder}`
  const list = byInstrumentFolder.get(key)
  if (list) list.push(song)
  else byInstrumentFolder.set(key, [song])
  byId.set(song.id, song)
}

export function songById(id: string): Song | undefined {
  return byId.get(id)
}

export function songsByInstrument(inst: Instrument): Song[] {
  return byInstrument[inst] ?? []
}

export function countByInstrument(inst: Instrument): number {
  return byInstrument[inst]?.length ?? 0
}

export function folderOf(song: Song): string {
  return song.folder
}

export function songsInFolder(inst: Instrument, folder: string): Song[] {
  return byInstrumentFolder.get(`${inst}:${folder}`) ?? []
}

/** 按「歌手 / 民谣与传统_按国籍 / 分类」分组，组内按子目录名称排序 */
export function folderGroups(inst: Instrument): { top: TopFolder; folders: FolderGroup[] }[] {
  const list = songsByInstrument(inst)
  return TOP_ORDER.map((top) => {
    const map = new Map<string, Song[]>()
    for (const song of list) {
      const parts = song.folder.split('/')
      if (parts[0] !== top) continue
      const sub = parts[1] ?? top
      const arr = map.get(sub) ?? []
      arr.push(song)
      map.set(sub, arr)
    }
    const folders: FolderGroup[] = Array.from(map.entries())
      .sort(([a], [b]) => {
        const pa = FOLDER_ORDER.indexOf(`${top}/${a}`)
        const pb = FOLDER_ORDER.indexOf(`${top}/${b}`)
        return (pa < 0 ? 999 : pa) - (pb < 0 ? 999 : pb) || a.localeCompare(b)
      })
      .map(([sub, songs]) => ({
        top,
        sub,
        folder: `${top}/${sub}`,
        name: FOLDER_LABEL[`${top}/${sub}`] ?? sub,
        count: songs.length,
        songs,
      }))
    return { top, folders }
  }).filter((group) => group.folders.length > 0)
}

export function folderTitle(folder: string): string {
  return FOLDER_LABEL[folder] ?? folder.split('/')[1] ?? folder
}

export function folderKicker(instName: string, folder: string): string {
  const top = folder.split('/')[0]
  return `星布谷地 · ${instName} · ${TOP_KICKER[top] ?? top}`
}
