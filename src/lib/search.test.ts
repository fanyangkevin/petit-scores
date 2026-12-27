import { describe, expect, it } from 'vitest'
import { highlightText, matchesSong, searchSongs, titlePinyin, tokenize } from './search'
import type { Song } from '../types/song'

const huahai: Song = {
  id: 'fc0ddtgm',
  title: '花海',
  subtitle: '《花海》· 周杰伦',
  credit: '周杰伦',
  bpm: 100,
  difficulty: 2,
  instrument: 'recorder',
  tags: ['流行', '周杰伦'],
  notes: '',
  rows: [],
  bars: 16,
  folder: 'tunes/cpop',
}

describe('search tokenize / matchesSong', () => {
  it('拆分多个关键词并忽略大小写', () => {
    expect(tokenize('  HuaHai  周杰伦 ')).toEqual(['huahai', '周杰伦'])
  })

  it('支持中文原文、拼音全拼、首字母与创作者搜索', () => {
    expect(matchesSong(huahai, ['花海'])).toBe(true)
    expect(matchesSong(huahai, ['huahai'])).toBe(true)
    expect(matchesSong(huahai, ['hua'])).toBe(true)
    expect(matchesSong(huahai, ['hh'])).toBe(true)
    expect(matchesSong(huahai, ['hy'])).toBe(true)
    expect(matchesSong(huahai, ['zhoujielun'])).toBe(true)
    expect(matchesSong(huahai, ['zjl'])).toBe(true)
    expect(matchesSong(huahai, ['huahai', '周杰伦'])).toBe(true)
    expect(matchesSong(huahai, ['huahai', '林俊杰'])).toBe(false)
    expect(matchesSong(huahai, ['xyz'])).toBe(false)
  })
})

describe('searchSongs 全站搜索排序', () => {
  const live: Song = { ...huahai, id: 'hua-hai-live', title: '花海 (Live)', credit: '周杰伦' }
  const ocean: Song = { ...huahai, id: 'fen-se-hai-yang', title: '粉色海洋', credit: '周杰伦' }
  const guitar: Song = { ...huahai, id: 'hua-hai-guitar', title: '花海（吉他）', instrument: 'guitar' }

  it('空查询返回空数组', () => {
    expect(searchSongs([huahai], '   ')).toEqual([])
  })

  it('按曲名相关度排序，完整一致排在前面', () => {
    const ids = searchSongs([ocean, live, huahai], '花海').map((s) => s.id)
    expect(ids[0]).toBe('fc0ddtgm')
    expect(ids).toContain('hua-hai-live')
    expect(searchSongs([ocean, live, huahai, guitar], '花海')).toHaveLength(4)
  })

  it('可跨乐器搜索并匹配创作者', () => {
    const res = searchSongs([huahai, guitar, ocean], '周杰伦')
    expect(res.map((s) => s.id).sort()).toEqual(['fc0ddtgm', 'fen-se-hai-yang', 'hua-hai-guitar'])
  })
})

describe('highlightText', () => {
  it('中文关键词按原文高亮', () => {
    expect(highlightText('花海', ['花'])).toEqual([
      { text: '花', hit: true },
      { text: '海', hit: false },
    ])
  })

  it('拼音与首字母命中时高亮对应汉字', () => {
    const chars = titlePinyin('fc0ddtgm')
    expect(highlightText('花海', ['hh'], chars)).toEqual([{ text: '花海', hit: true }])
    expect(highlightText('花海', ['hy'], chars)).toEqual([{ text: '花海', hit: true }])
    expect(highlightText('花海', ['hua'], chars)).toEqual([
      { text: '花', hit: true },
      { text: '海', hit: false },
    ])
    expect(highlightText('花海', ['hai'], chars)).toEqual([
      { text: '花', hit: false },
      { text: '海', hit: true },
    ])
  })

  it('没有命中时保留原文', () => {
    expect(highlightText('花海', ['xyz'], titlePinyin('hua-hai'))).toEqual([{ text: '花海', hit: false }])
  })
})
