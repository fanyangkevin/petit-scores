import { describe, expect, it } from 'vitest'
import {
  MAX_RECORDS,
  addPracticeRecord,
  buildPracticeNotes,
  calcAccuracy,
  createEmptyProfile,
  formatRecordTime,
  recentUniqueRecords,
  sanitizeProfile,
  summarizeToday,
  type PracticeRecord,
} from './practice'

function makeRecord(overrides: Partial<PracticeRecord> = {}): PracticeRecord {
  return {
    at: Date.now(),
    songId: 'song-a',
    score: 1000,
    maxCombo: 10,
    accuracy: 90,
    perfect: 8,
    good: 1,
    miss: 1,
    total: 10,
    speed: 1,
    mode: 'standard',
    loop: false,
    durationMs: 20000,
    ...overrides,
  }
}

describe('calcAccuracy', () => {
  it('按完美 100 / 不错 60 计算，无判定时返回 null', () => {
    expect(calcAccuracy(8, 1, 1)).toBe(86)
    expect(calcAccuracy(0, 0, 0)).toBeNull()
  })
})

describe('buildPracticeNotes', () => {
  const rows = ['A S | D F |']

  it('按 BPM 与速度计算落下时间', () => {
    const normal = buildPracticeNotes(rows, 60, 1)
    expect(normal.map((n) => n.targetMs)).toEqual([0, 1000, 2000, 3000])
    const slow = buildPracticeNotes(rows, 60, 0.5)
    expect(slow.map((n) => n.targetMs)).toEqual([0, 2000, 4000, 6000])
  })

  it('只保留指定小节范围内的音，并把时间平移到段首', () => {
    const list = buildPracticeNotes(rows, 60, 1, { startBeat: 2, endBeat: 4 })
    expect(list.map((n) => n.note)).toEqual(['D', 'F'])
    expect(list.map((n) => n.sheetStart)).toEqual([2, 3])
    expect(list.map((n) => n.targetMs)).toEqual([0, 1000])
  })
})

describe('addPracticeRecord', () => {
  it('首次记录写入最佳成绩，刷新记录标记', () => {
    const state = createEmptyProfile()
    const flags = addPracticeRecord(state, makeRecord())
    expect(flags).toEqual({ score: true, combo: true, accuracy: true })
    expect(state.bests['song-a']).toMatchObject({ score: 1000, combo: 10, accuracy: 90 })
  })

  it('更高分 / 更高连击 / 更高准确率分别刷新', () => {
    const state = createEmptyProfile()
    addPracticeRecord(state, makeRecord())
    const flags = addPracticeRecord(state, makeRecord({ score: 1500, maxCombo: 12, accuracy: 95 }))
    expect(flags).toEqual({ score: true, combo: true, accuracy: true })
    const lower = addPracticeRecord(state, makeRecord({ score: 800, maxCombo: 8, accuracy: 80 }))
    expect(lower).toEqual({ score: false, combo: false, accuracy: false })
    expect(state.bests['song-a']).toMatchObject({ score: 1500, combo: 12, accuracy: 95 })
  })

  it('只提示模式与 AB 循环不更新最佳成绩，但仍进入历史', () => {
    const state = createEmptyProfile()
    const relaxed = makeRecord({ mode: 'relaxed', accuracy: null, score: 0, maxCombo: 0 })
    expect(addPracticeRecord(state, relaxed)).toEqual({ score: false, combo: false, accuracy: false })
    const loop = makeRecord({ loop: true, score: 9999 })
    expect(addPracticeRecord(state, loop)).toEqual({ score: false, combo: false, accuracy: false })
    expect(state.bests['song-a']).toBeUndefined()
    expect(state.records).toHaveLength(2)
  })

  it('历史记录超过上限时截断', () => {
    const state = createEmptyProfile()
    for (let i = 0; i < MAX_RECORDS + 5; i += 1) addPracticeRecord(state, makeRecord({ at: i }))
    expect(state.records).toHaveLength(MAX_RECORDS)
  })
})

describe('sanitizeProfile / 汇总辅助', () => {
  it('丢弃非法数据并去重', () => {
    const clean = sanitizeProfile({
      favorites: ['a', 'a', 3],
      learned: ['b'],
      bests: { x: { score: 120, combo: 4, accuracy: 88, lastAt: 10 }, bad: { score: 'x' } },
      records: [{ songId: 'a', at: 1, score: 10, maxCombo: 2, mode: 'weird' }, null],
    })
    expect(clean.favorites).toEqual(['a'])
    expect(clean.bests.x.score).toBe(120)
    expect(clean.bests.bad).toBeUndefined()
    expect(clean.records).toHaveLength(1)
    expect(clean.records[0].mode).toBe('standard')
    expect(sanitizeProfile(null)).toEqual(createEmptyProfile())
  })

  it('最近练习按曲目去重，今日概览只统计当天记录', () => {
    const now = new Date(2026, 11, 23, 15, 0).getTime()
    const todayA = new Date(2026, 11, 23, 10, 0).getTime()
    const todayB = new Date(2026, 11, 23, 11, 0).getTime()
    const yesterday = new Date(2026, 11, 22, 10, 0).getTime()
    const records = [
      makeRecord({ at: todayB, songId: 'a', accuracy: 96 }),
      makeRecord({ at: todayA, songId: 'a', accuracy: 80 }),
      makeRecord({ at: yesterday, songId: 'b', accuracy: 99 }),
    ]
    expect(recentUniqueRecords(records).map((r) => r.songId)).toEqual(['a', 'b'])
    expect(summarizeToday(records, now)).toEqual({ count: 2, songCount: 1, bestAccuracy: 96 })
  })

  it('按今天 / 昨天 / 日期格式化时间', () => {
    const now = new Date(2026, 11, 23, 15, 0).getTime()
    expect(formatRecordTime(new Date(2026, 11, 23, 9, 5).getTime(), now)).toBe('今天 09:05')
    expect(formatRecordTime(new Date(2026, 11, 22, 20, 30).getTime(), now)).toBe('昨天 20:30')
    expect(formatRecordTime(new Date(2026, 11, 20, 8, 0).getTime(), now)).toBe('12-20 08:00')
  })
})
