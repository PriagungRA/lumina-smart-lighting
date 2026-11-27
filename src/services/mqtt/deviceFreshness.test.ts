import { describe, expect, it } from 'vitest'
import { getExpiredDeviceAvailability } from './deviceFreshness'

describe('device freshness', () => {
  it('marks only an online device stale after the heartbeat timeout', () => {
    expect(getExpiredDeviceAvailability('online', 0, 44_000)).toBeUndefined()
    expect(getExpiredDeviceAvailability('online', 0, 46_000)).toBe('stale')
    expect(getExpiredDeviceAvailability('offline', 0, 99_000)).toBeUndefined()
  })
})
