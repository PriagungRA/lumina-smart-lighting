import { describe, expect, it } from 'vitest'
import { useLuminaStore } from './useLuminaStore'

describe('device state synchronization', () => {
  it('does not turn an incoming state echo into a new command revision', () => {
    useLuminaStore.setState({ commandRevision: 20, commandAcknowledgement: { status: 'pending', commandId: 'command-1' } })
    useLuminaStore.getState().setLampFromDevice({
      deviceId: 'desk', timestamp: Date.now(), commandId: 'command-1',
      lamp: { power: true, brightness: 50, cct: 4000 },
    })
    expect(useLuminaStore.getState().commandRevision).toBe(20)
    expect(useLuminaStore.getState().lamp).toEqual({ power: true, brightness: 50, cct: 4000 })
  })
})

describe('sensor readings', () => {
  it('clears demo readings so a device without sensors shows no values', () => {
    const store = useLuminaStore.getState()
    store.setTelemetry({ voltage: 24, current: 1, power: 24, lux: 300, uptime: 8, timestamp: Date.now() })
    expect(useLuminaStore.getState().telemetryReceived).toBe(true)
    store.resetReadings()
    expect(useLuminaStore.getState().telemetryReceived).toBe(false)
    expect(useLuminaStore.getState().spectrumReceived).toBe(false)
    expect(useLuminaStore.getState().telemetry.power).toBe(0)
  })
})
