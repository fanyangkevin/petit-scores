import { describe, expect, it } from 'vitest'
import { normalizePlaybackSpeed } from './usePrefs'

describe('normalizePlaybackSpeed', () => {
  it('限制在 0.5x–2x 并对齐到 0.25 档位', () => {
    expect(normalizePlaybackSpeed(0.1)).toBe(0.5)
    expect(normalizePlaybackSpeed(0.75)).toBe(0.75)
    expect(normalizePlaybackSpeed(1)).toBe(1)
    expect(normalizePlaybackSpeed(1.26)).toBe(1.25)
    expect(normalizePlaybackSpeed(5)).toBe(2)
    expect(normalizePlaybackSpeed('abc')).toBe(1)
  })
})
