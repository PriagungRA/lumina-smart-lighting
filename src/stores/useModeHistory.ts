import { useMemo } from 'react'
import { historyForMode } from '../utils/history'
import { useLuminaStore } from './useLuminaStore'

/** History for the active mode only, so demo samples never appear as hardware readings. */
export function useModeHistory() {
  const history = useLuminaStore((state) => state.history)
  const mode = useLuminaStore((state) => state.mode)
  const deviceId = useLuminaStore((state) => state.deviceId)
  return useMemo(() => historyForMode(history, mode, deviceId), [history, mode, deviceId])
}
