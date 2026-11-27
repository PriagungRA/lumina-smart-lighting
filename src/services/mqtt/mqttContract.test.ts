import { describe, expect, it } from 'vitest'
import { parseAvailabilityPayload, parseStatePayload } from './mqttContract'

describe('MQTT payload contracts', () => {
  it('normalizes device state and rejects invalid ranges or device IDs', () => {
    expect(parseStatePayload({ device_id: 'desk', timestamp: 1_800_000_000, power: true, brightness: 60, cct: 4000 }, 'desk').timestamp).toBe(1_800_000_000_000)
    expect(() => parseStatePayload({ device_id: 'other', timestamp: Date.now(), power: true, brightness: 60, cct: 4000 }, 'desk')).toThrow()
    expect(() => parseStatePayload({ device_id: 'desk', timestamp: Date.now(), power: true, brightness: 101, cct: 4000 }, 'desk')).toThrow()
  })
  it('parses availability as plain text or JSON', () => {
    expect(parseAvailabilityPayload('offline', 'desk', 100).status).toBe('offline')
    expect(parseAvailabilityPayload(JSON.stringify({ device_id: 'desk', status: 'online' }), 'desk', 100).status).toBe('online')
    expect(() => parseAvailabilityPayload('maybe', 'desk')).toThrow()
  })
})
