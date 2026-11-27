import { SENSOR_TIMEOUTS_MS } from './mqttContract'
import type { DeviceAvailability, SensorKey, SensorLastSeen, SensorStatuses } from '../../types'

export function getExpiredSensorStatuses(statuses: SensorStatuses, lastSeen: SensorLastSeen, now: number, thresholds = SENSOR_TIMEOUTS_MS): Partial<SensorStatuses> {
  const expired: Partial<SensorStatuses> = {}
  const keys: SensorKey[] = ['ina226', 'bh1750', 'as7341']
  for (const key of keys) {
    const lastSeenAt = lastSeen[key]
    if (statuses[key] === 'connected' && lastSeenAt !== undefined && now - lastSeenAt > thresholds[key]) expired[key] = 'stale'
  }
  return expired
}

export function getExpiredDeviceAvailability(status: DeviceAvailability, lastSeenAt: number | undefined, now: number, timeout = SENSOR_TIMEOUTS_MS.esp32): DeviceAvailability | undefined {
  return status === 'online' && lastSeenAt !== undefined && now - lastSeenAt > timeout ? 'stale' : undefined
}
