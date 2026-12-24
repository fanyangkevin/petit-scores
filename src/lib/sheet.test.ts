import { describe, expect, it } from 'vitest'
import { buildBarLayout, buildRenderBars, getBarRanges, parseBarsFlat, parseSheetData } from './sheet'

describe('parseSheetData', () => {
  it('解析单音、延音、休止与跨小节延音', () => {
    const { events, totalBeats } = parseSheetData(['A - S 0 | A - - - |'])
    expect(totalBeats).toBe(8)
    expect(events).toEqual([
      { note: 'A', start: 0, dur: 2 },
      { note: 'S', start: 2, dur: 1 },
      { note: 'A', start: 4, dur: 4 },
    ])
  })

  it('括号把一拍等分，延音可作用在括号内', () => {
    const { events, totalBeats } = parseSheetData(['[AS] [F--J]'])
    expect(totalBeats).toBe(2)
    expect(events[0]).toEqual({ note: 'A', start: 0, dur: 0.5 })
    expect(events[1]).toEqual({ note: 'S', start: 0.5, dur: 0.5 })
    expect(events[2].note).toBe('F')
    expect(events[2].start).toBe(1)
    expect(events[2].dur).toBeCloseTo(0.75)
    expect(events[3].note).toBe('J')
    expect(events[3].start).toBeCloseTo(1.75)
  })

  it('休止会打断延音链', () => {
    const { events } = parseSheetData(['A 0 -'])
    expect(events).toHaveLength(1)
    expect(events[0].dur).toBe(1)
  })
})

describe('parseBarsFlat / buildBarLayout', () => {
  it('按小节线拆分小节并记录起始拍', () => {
    expect(parseBarsFlat(['A S | D [FJ] K |'])).toEqual([['A', 'S'], ['D', '[FJ]', 'K']])
    const layout = buildBarLayout(['A S | D [FJ] K'])
    expect(layout).toHaveLength(2)
    expect(layout[1].beats.map((b) => b.start)).toEqual([2, 3, 4])
    expect(layout[1].wrap).toBe(false)
  })

  it('超过 8 拍的小节标记折行', () => {
    const layout = buildBarLayout(['A A A A A A A A A'])
    expect(layout[0].wrap).toBe(true)
  })
})

describe('buildRenderBars', () => {
  it('超过 4 等分的括号拍标记为 long，普通 4 等分不标记', () => {
    const rows = ['[ASDF] [F-D-S--0]']
    const bars = buildRenderBars(rows, 'recorder', 'letter')
    expect(bars[0].beats[0].long).toBe(false)
    expect(bars[0].beats[1].long).toBe(true)
    expect(bars[0].beats[1].beatClass).toContain('long')
  })

  it('数字键位与字母键位的主副标记互换，并按参数缓存结果', () => {
    const rows = ['[AS] -']
    const letter = buildRenderBars(rows, 'recorder', 'letter')
    const digit = buildRenderBars(rows, 'recorder', 'digit')
    expect(letter[0].beats[0].units[0].primary).toBe('A')
    expect(letter[0].beats[0].units[0].secondary).toBe('1')
    expect(digit[0].beats[0].units[0].primary).toBe('1')
    expect(digit[0].beats[0].units[0].secondary).toBe('A')
    expect(buildRenderBars(rows, 'recorder', 'digit')).toBe(digit)
  })
})

describe('getBarRanges', () => {
  it('返回每个小节的起始拍与拍数，供 AB 循环框选', () => {
    expect(getBarRanges(['A S | D [FJ] K | 0 - - - |'])).toEqual([
      { start: 0, beats: 2 },
      { start: 2, beats: 3 },
      { start: 5, beats: 4 },
    ])
  })
})

describe('吉他谱键位与和弦标注', () => {
  const rows = ['J - K L']

  it('字母键位下大字为实际按键、小字为对应和弦', () => {
    const bars = buildRenderBars(rows, 'guitar', 'letter')
    const units = bars[0].beats.map((b) => b.units[0])
    expect(units.map((u) => u.primary)).toEqual(['J', '', 'K', 'L'])
    expect(units[0].secondary).toBe('G')
    expect(units[0].secondaryClass).toBe('gchord')
    expect(units[2].secondary).toBe('Am')
    expect(units[3].secondary).toBe('G7')
  })

  it('和弦优先模式下大字为和弦名称、小字为对应按键，不显示数字简谱', () => {
    const bars = buildRenderBars(rows, 'guitar', 'digit')
    const units = bars[0].beats.map((b) => b.units[0])
    expect(units.map((u) => u.primary)).toEqual(['G', '', 'Am', 'G7'])
    expect(units.map((u) => u.secondary)).toEqual(['J', '', 'K', 'L'])
    expect(units[0].noteClass).toBe('gchord')
    expect(units[0].secondaryClass).toBe('')
  })
})
