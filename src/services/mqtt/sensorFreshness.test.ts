import { describe, expect, it } from 'vitest'
import { getExpiredDeviceAvailability, getExpiredSensorStatuses } from './sensorFreshness'

describe('sensor freshness', () => {
  it('marks only connected sensors stale after their independent thresholds', () => {
    const result = getExpiredSensorStatuses({ ina226: 'connected', bh1750: 'connected', as7341: 'demo' }, { ina226: 1000, bh1750: 25000, as7341: 0 }, 22001)
    expect(result).toEqual({ ina226: 'stale' })
  })
  it('marks an online device stale without changing broker state', () => {
    expect(getExpiredDeviceAvailability('online', 0, 46_000)).toBe('stale')
    expect(getExpiredDeviceAvailability('offline', 0, 99_000)).toBeUndefined()
  })
})
