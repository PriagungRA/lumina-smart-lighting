import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useLuminaStore } from './useLuminaStore'

const report = (timestamp: number, brightness: number, commandId?: string) => ({ deviceId: 'desk', timestamp, commandId, lamp: { power: true, brightness, cct: 4000 } })

describe('device state synchronization', () => {
  beforeEach(() => { useLuminaStore.getState().disconnect(); useLuminaStore.setState({ activity: [] }) })

  it('does not turn an incoming state echo into a new command revision', () => {
    useLuminaStore.setState({ commandRevision: 20, commandAcknowledgement: { status: 'pending', commandId: 'command-1' } })
    useLuminaStore.getState().setLampFromDevice(report(Date.now(), 50, 'command-1'))
    expect(useLuminaStore.getState().commandRevision).toBe(20)
    expect(useLuminaStore.getState().lamp).toEqual({ power: true, brightness: 50, cct: 4000 })
  })

  it('logs only real changes and merges rapid ones from the same source', () => {
    const { setLampFromDevice } = useLuminaStore.getState()
    setLampFromDevice(report(1000, 30))
    setLampFromDevice(report(2000, 30))
    expect(useLuminaStore.getState().activity).toHaveLength(0)
    setLampFromDevice(report(3000, 40, 'a'))
    setLampFromDevice(report(3500, 60, 'b'))
    setLampFromDevice(report(4000, 20))
    expect(useLuminaStore.getState().activity.map((event) => [event.label, event.detail.includes('60%')])).toEqual([['Changed on the lamp', false], ['Changed from web', true]])
  })

  it('shows the confirmed lamp state again after a failed command so it can be retried', () => {
    const store = useLuminaStore.getState()
    store.setLampFromDevice(report(1000, 30))
    store.setLamp({ brightness: 80 })
    const revision = useLuminaStore.getState().commandRevision
    store.setCommandAcknowledgement({ status: 'timeout', commandId: 'lost' })
    expect(useLuminaStore.getState().lamp.brightness).toBe(30)
    expect(useLuminaStore.getState().commandRevision).toBe(revision)
    store.setLamp({ brightness: 80 })
    expect(useLuminaStore.getState().commandRevision).toBe(revision + 1)
  })

  it('logs changes on a plain http page where crypto.randomUUID is missing', () => {
    vi.stubGlobal('crypto', {})
    useLuminaStore.getState().setLampFromDevice(report(1000, 30))
    useLuminaStore.getState().setLampFromDevice(report(2000, 40))
    expect(useLuminaStore.getState().activity).toHaveLength(1)
    vi.unstubAllGlobals()
  })

  it('forgets the previous device when disconnecting', () => {
    const store = useLuminaStore.getState()
    store.connect()
    store.setLampFromDevice(report(1000, 30))
    store.setDeviceAvailability('online', 1000)
    store.disconnect()
    expect(useLuminaStore.getState()).toMatchObject({ connectionRequest: 0, deviceState: null, deviceAvailability: 'unknown' })
  })
})
