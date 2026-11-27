import { describe, expect, it } from 'vitest'
import { parseAvailabilityPayload, parseSpectrumPayload, parseStatePayload, parseStatusPayload, parseTelemetryPayload } from './mqttContract'

describe('MQTT payload contracts', () => {
  it('normalizes device state and rejects invalid ranges or device IDs', () => {
    expect(parseStatePayload({ device_id: 'desk', timestamp: 1_800_000_000, power: true, brightness: 60, cct: 4000 }, 'desk').timestamp).toBe(1_800_000_000_000)
    expect(() => parseStatePayload({ device_id: 'other', timestamp: Date.now(), power: true, brightness: 60, cct: 4000 }, 'desk')).toThrow()
    expect(() => parseStatePayload({ device_id: 'desk', timestamp: Date.now(), power: true, brightness: 101, cct: 4000 }, 'desk')).toThrow()
  })
  it('validates telemetry and all eight integer spectrum channels', () => {
    expect(parseTelemetryPayload({ device_id: 'desk', timestamp: '2026-11-04T00:00:00Z', voltage: 24, current: 1, power: 24, lux: 300, uptime: 8 }, 'desk').power).toBe(24)
    const channels = { violet: 1, blue: 2, cyan: 3, green: 4, yellow: 5, orange: 6, red: 7, nir: 8 }
    expect(parseSpectrumPayload({ device_id: 'desk', timestamp: Date.now(), channels }, 'desk').channels.nir).toBe(8)
    expect(() => parseSpectrumPayload({ device_id: 'desk', timestamp: Date.now(), channels: { ...channels, nir: 1.5 } }, 'desk')).toThrow()
  })
  it('parses availability and independent sensor health', () => {
    expect(parseAvailabilityPayload('offline', 'desk', 100).status).toBe('offline')
    expect(parseStatusPayload(JSON.stringify({ device_id: 'desk', timestamp: 100, availability: 'online', sensors: { ina226: 'offline' } }), 'desk').sensors.ina226).toBe('disconnected')
  })
})
