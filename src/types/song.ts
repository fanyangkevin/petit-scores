export type Instrument = 'recorder' | 'guitar'

export interface Song {
  id: string
  title: string
  subtitle: string
  /** 歌手 / 演唱者，用于筛选与搜索；纯音乐或不明时缺省 */
  artist?: string
  bpm: number
  difficulty: number
  instrument: Instrument
  tags: string[]
  notes: string
  /** 谱面原文按行保存，每行可能包含多个以 | 分隔的小节 */
  rows: string[]
  bars: number
  /** 英文分类路径，形如「artists/vae」「genres/genshin」 */
  folder: string
}

export interface NoteEvent {
  note: string
  start: number
  dur: number
}

export interface BeatLayout {
  tk: string
  syms: string[]
  start: number
}

export interface BarLayout {
  beats: BeatLayout[]
  /** 超过 8 拍的小节，在卡片内自动折行 */
  wrap: boolean
}
