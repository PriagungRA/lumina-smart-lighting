import type { AppMode, HistoryPoint } from '../types'

export const HISTORY_LIMIT = 10_080

export function appendHistoryPoint(history: HistoryPoint[], point: HistoryPoint): HistoryPoint[] {
  const last = history.at(-1)
  if (last && point.timestamp <= last.timestamp) return history
  const repeatedBurst = last && point.timestamp - last.timestamp < 5_000 &&
    last.deviceId === point.deviceId && last.voltage === point.voltage && last.current === point.current &&
    last.power === point.power && last.lux === point.lux && last.brightness === point.brightness &&
    last.cct === point.cct && last.isOn === point.isOn
  return repeatedBurst ? history : [...history, point].slice(-HISTORY_LIMIT)
}

/** Hardware samples carry a deviceId, simulated samples do not. */
export function historyForMode(history: HistoryPoint[], mode: AppMode, deviceId: string): HistoryPoint[] {
  return history.filter((point) => mode === 'hardware' ? point.deviceId === deviceId.trim() : !point.deviceId)
}

export function normalizeHistory(history: HistoryPoint[]): HistoryPoint[] {
  const unique = new Map<number, HistoryPoint>()
  for (const point of history) unique.set(point.timestamp, point)
  return [...unique.values()].sort((a, b) => a.timestamp - b.timestamp).slice(-HISTORY_LIMIT)
}
