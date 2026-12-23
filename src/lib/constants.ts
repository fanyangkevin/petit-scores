import type { Instrument } from '../types/song'

export const NOTE_KEYS = ['A', 'S', 'D', 'F', 'J', 'K', 'L'] as const
export type NoteKey = (typeof NOTE_KEYS)[number]

export const DIGITS = ['1', '2', '3', '4', '5', '6', '7'] as const
export const SOLFEGE = ['do', 're', 'mi', 'fa', 'sol', 'la', 'ti'] as const

/** 竖笛七个音的频率（C4–B4） */
export const NOTE_FREQ: Record<NoteKey, number> = {
  A: 261.63,
  S: 293.66,
  D: 329.63,
  F: 349.23,
  J: 392.0,
  K: 440.0,
  L: 493.88,
}

export const GUITAR_CHORDS: Record<NoteKey, string> = {
  A: 'C',
  S: 'Dm',
  D: 'Em',
  F: 'F',
  J: 'G',
  K: 'Am',
  L: 'G7',
}

export const CHORD_FREQ: Record<string, number[]> = {
  C: [130.81, 164.81, 196.0],
  Dm: [146.83, 174.61, 220.0],
  Em: [164.81, 196.0, 246.94],
  F: [174.61, 220.0, 261.63],
  G: [196.0, 246.94, 293.66],
  Am: [220.0, 261.63, 329.63],
  G7: [196.0, 246.94, 293.66, 349.23],
}

export const DIFF_LABEL: Record<number, string> = { 1: '入门', 2: '进阶', 3: '挑战' }
export const INSTRUMENT_DIR: Record<Instrument, string> = {
  recorder: '竖笛',
  guitar: '吉他',
}

export const TOP_ORDER = ['hot', 'otaku', 'tunes', 'folk', 'misc'] as const
export type TopFolder = (typeof TOP_ORDER)[number]

export const TOP_LABEL: Record<string, string> = {
  hot: '热门与有梗',
  otaku: '二次元',
  tunes: '歌单',
  folk: '民谣与童谣',
  misc: '其他',
}

export const TOP_KICKER: Record<string, string> = {
  hot: '热门与有梗',
  otaku: '二次元',
  tunes: '歌单',
  folk: '民谣与童谣',
  misc: '其他',
}

export const SECTION_DESC: Record<string, string> = {
  hot: '先弹最上头的：热梗整活、原神、刷屏热歌',
  otaku: '动漫、VOCALOID、游戏音乐',
  tunes: '华语流行、日系、外语、纯音乐与影视回忆',
  folk: '传统民谣按国籍，外加儿歌入门',
  misc: '原创、军旅与爱国及其他',
}

/** 分类显示顺序（越靠前越先展示） */
export const FOLDER_ORDER: string[] = [
  'hot/meme',
  'hot/genshin',
  'hot/viral',
  'hot/hoyo-other',
  'otaku/anime',
  'otaku/vocaloid',
  'otaku/games',
  'tunes/cpop',
  'tunes/jpop',
  'tunes/global',
  'tunes/instrumental',
  'tunes/screen',
  'folk/china',
  'folk/uk',
  'folk/usa',
  'folk/france',
  'folk/germany',
  'folk/europe-other',
  'folk/kids',
  'misc/original',
  'misc/patriotic',
  'misc/other',
]

/** 英文路径对应的显示名称；中文歌手名优先用公开英文名，没有则用汉语拼音 */
export const FOLDER_LABEL: Record<string, string> = {
  'hot/meme': '热梗整活',
  'hot/genshin': '原神',
  'hot/viral': '刷屏热歌',
  'hot/hoyo-other': '崩铁 / 绝区零 / 崩坏3',
  'otaku/anime': '动漫',
  'otaku/vocaloid': 'VOCALOID · 虚拟歌姬',
  'otaku/games': '游戏BGM',
  'tunes/cpop': '华语流行',
  'tunes/jpop': '日系流行',
  'tunes/global': '外语流行',
  'tunes/instrumental': '纯音乐与古典',
  'tunes/screen': '影视与童年回忆',
  'folk/china': '中国',
  'folk/germany': '德国',
  'folk/europe-other': '欧洲其他',
  'folk/france': '法国',
  'folk/usa': '美国',
  'folk/uk': '英国',
  'folk/kids': '儿歌与入门',
  'misc/original': '原创',
  'misc/patriotic': '军旅与爱国',
  'misc/other': '其他',
}

export interface InstrumentMeta {
  dir: string
  name: string
  en: string
  countLabel: string
  desc: string
  gradA: string
  gradB: string
  gradC: string
  accent: string
  icon: string
}

const RECORDER_ICON =
  '<svg viewBox="0 0 64 64" width="86" height="86" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><rect x="25" y="6" width="14" height="52" rx="7"/><circle cx="32" cy="18" r="2.4" fill="currentColor" stroke="none"/><circle cx="32" cy="27" r="2.4" fill="currentColor" stroke="none"/><circle cx="32" cy="36" r="2.4" fill="currentColor" stroke="none"/><circle cx="32" cy="45" r="2.4" fill="currentColor" stroke="none"/><path d="M32 52v4"/></svg>'

const GUITAR_ICON =
  '<svg viewBox="0 0 64 64" width="86" height="86" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M40 8l6 6-22 22"/><path d="M46 14l4-3 3 3-3 4"/><path d="M24 34c-6 0-10 4-10 9 0 2 1 4 2 5-2 2-4 4-4 6 0 4 4 7 11 7 9 0 15-6 15-14 0-5-2-8-6-10l8-8-8-8-10 10c2 1 3 2 4 3z"/><circle cx="23" cy="49" r="3.2"/><circle cx="28" cy="44" r="2.2"/></svg>'

export const INSTRUMENT_META: Record<Instrument, InstrumentMeta> = {
  recorder: {
    dir: '竖笛',
    name: '竖笛馆',
    en: 'RECORDER',
    countLabel: '首竖笛曲谱',
    desc: '七音单八度竖笛 · 字母键位 A S D F J K L（对应 1–7）',
    gradA: '#2f8f72',
    gradB: '#c9eedd',
    gradC: '#fff1cf',
    accent: '#2f8f72',
    icon: RECORDER_ICON,
  },
  guitar: {
    dir: '吉他',
    name: '吉他馆',
    en: 'GUITAR',
    countLabel: '首吉他曲谱',
    desc: '七和弦伴奏谱 · A=C · S=Dm · D=Em · F=F · J=G · K=Am · L=G7',
    gradA: '#d9785a',
    gradB: '#ffd7bf',
    gradC: '#fff0c9',
    accent: '#d9785a',
    icon: GUITAR_ICON,
  },
}

export const AUTHOR_NAME = 'fykevin'
export const AUTHOR_GITHUB = 'https://github.com/fanyangkevin'
