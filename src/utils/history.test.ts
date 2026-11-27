import { describe, expect, it } from 'vitest'
import type { HistoryPoint } from '../types'
import { appendHistoryPoint, historyForMode, normalizeHistory, HISTORY_LIMIT } from './history'

const point = (timestamp: number): HistoryPoint => ({ timestamp, voltage: 24, current: 1, power: 24, lux: 400, uptime: 1, brightness: 100, cct: 4000, isOn: true })
describe('history retention', () => {
  it('deduplicates repeated/out-of-order points and normalizes persisted history', () => {
    const first = point(1000)
    const once = appendHistoryPoint([], first)
    expect(appendHistoryPoint(once, point(1000))).toBe(once)
    expect(appendHistoryPoint(once, point(900))).toBe(once)
    expect(normalizeHistory([point(2000), point(1000), point(2000)]).map((p) => p.timestamp)).toEqual([1000, 2000])
  })
  it('caps history at 10,080 entries', () => {
    expect(appendHistoryPoint(Array.from({ length: HISTORY_LIMIT }, (_, i) => point(i * 5000)), point(HISTORY_LIMIT * 5000))).toHaveLength(HISTORY_LIMIT)
  })
})
describe('history per mode', () => {
  it('never shows demo samples as hardware readings or the reverse', () => {
    const history = [point(1000), { ...point(2000), deviceId: 'desk' }, { ...point(3000), deviceId: 'other' }]
    expect(historyForMode(history, 'hardware', 'desk').map((p) => p.timestamp)).toEqual([2000])
    expect(historyForMode(history, 'simulation', 'desk').map((p) => p.timestamp)).toEqual([1000])
  })
})
