import { DEVICE_TIMEOUT_MS } from './mqttContract'
import type { DeviceAvailability } from '../../types'

export function getExpiredDeviceAvailability(status: DeviceAvailability, lastSeenAt: number | undefined, now: number, timeout = DEVICE_TIMEOUT_MS): DeviceAvailability | undefined {
  return status === 'online' && lastSeenAt !== undefined && now - lastSeenAt > timeout ? 'stale' : undefined
}
