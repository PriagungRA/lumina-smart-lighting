import { create } from 'zustand'
import type { ActivityEvent, CommandAcknowledgement, ConnectionStatus, DeviceAvailability, DeviceState, LampState } from '../types'
import { describeLamp, initialLamp } from '../utils/lighting'

const ACTIVITY_KEY = 'lumina-activity-v2'
const ACTIVITY_LIMIT = 5
/** Perubahan beruntun dari sumber yang sama (menggeser slider) digabung jadi satu catatan. */
const ACTIVITY_MERGE_MS = 5000
const SETTINGS_KEY = 'lumina-settings'
type SafeSettings = { deviceId?: string; brokerUrl?: string; deviceName?: string }
type Store = {
  lamp: LampState; deviceState: DeviceState | null; activity: ActivityEvent[]
  connection: ConnectionStatus; deviceAvailability: DeviceAvailability; deviceLastSeen?: number
  commandAcknowledgement: CommandAcknowledgement; protocolError: string
  deviceId: string; brokerUrl: string; username: string; password: string; deviceName: string
  /** 0 berarti pengguna tidak meminta sambungan. Naik setiap tombol Connect ditekan. */
  connectionRequest: number; commandRevision: number
  setLamp: (patch: Partial<LampState>) => void
  setLampFromDevice: (deviceState: DeviceState) => void
  setDeviceAvailability: (status: DeviceAvailability, lastSeen?: number) => void
  setCommandAcknowledgement: (acknowledgement: CommandAcknowledgement) => void
  setProtocolError: (message: string) => void
  setConnection: (status: ConnectionStatus) => void
  connect: () => void; disconnect: () => void; resetDevice: () => void
  setSetting: (key: 'deviceId'|'brokerUrl'|'username'|'password'|'deviceName', value: string) => void
}

function readSettings(): SafeSettings {
  try {
    if (typeof window === 'undefined') return {}
    const raw = JSON.parse(window.localStorage.getItem(SETTINGS_KEY) || '{}') as SafeSettings
    return { deviceId: raw.deviceId, brokerUrl: raw.brokerUrl, deviceName: raw.deviceName }
  } catch { return {} }
}
function readActivity(): ActivityEvent[] {
  try {
    if (typeof window === 'undefined') return []
    const raw: unknown = JSON.parse(window.localStorage.getItem(ACTIVITY_KEY) || '[]')
    if (!Array.isArray(raw)) return []
    return raw.filter((item): item is ActivityEvent => item && typeof item.id === 'string' && typeof item.label === 'string' && typeof item.detail === 'string' && Number.isFinite(item.timestamp)).slice(0, ACTIVITY_LIMIT)
  } catch { return [] }
}
function persist(key: string, value: unknown) {
  try { window.localStorage.setItem(key, JSON.stringify(value)) } catch { /* storage may be unavailable or full */ }
}
const emptyDevice = () => ({ deviceState: null, deviceAvailability: 'unknown' as const, deviceLastSeen: undefined, commandAcknowledgement: { status: 'idle' as const }, protocolError: '' })
const safeSettings = readSettings()

export const useLuminaStore = create<Store>((set) => ({
  lamp: initialLamp,
  ...emptyDevice(),
  activity: readActivity(),
  connection: 'disconnected',
  deviceId: safeSettings.deviceId || import.meta.env.VITE_DEVICE_ID || 'lumina-desk-01',
  brokerUrl: safeSettings.brokerUrl || import.meta.env.VITE_MQTT_URL || '',
  username: '', password: '', deviceName: safeSettings.deviceName || 'Studio Light',
  connectionRequest: 0, commandRevision: 0,
  setLamp: (patch) => set((state) => {
    const next = { ...state.lamp, ...patch }
    if (next.power === state.lamp.power && next.brightness === state.lamp.brightness && next.cct === state.lamp.cct) return state
    return { lamp: next, commandRevision: state.commandRevision + 1 }
  }),
  setLampFromDevice: (deviceState) => set((state) => {
    const { lamp, commandId, timestamp } = deviceState
    const previous = state.deviceState?.lamp
    const waitingForDifferentAck = state.commandAcknowledgement.status === 'pending' && commandId !== state.commandAcknowledgement.commandId
    const next = { deviceState, lamp: waitingForDifferentAck ? state.lamp : lamp }
    // Laporan pertama setelah tersambung bukan perubahan.
    if (!previous || (previous.power === lamp.power && previous.brightness === lamp.brightness && previous.cct === lamp.cct)) return next
    const label = commandId ? 'Changed from web' : 'Changed on the lamp'
    const latest = state.activity[0]
    const merge = latest?.label === label && timestamp - latest.timestamp < ACTIVITY_MERGE_MS
    // crypto.randomUUID hanya ada di https/localhost, jadi tidak dipakai.
    const entry = { id: `${timestamp}-${Math.random().toString(36).slice(2, 8)}`, label, detail: describeLamp(lamp), timestamp }
    const activity = [entry, ...state.activity.slice(merge ? 1 : 0)].slice(0, ACTIVITY_LIMIT)
    persist(ACTIVITY_KEY, activity)
    return { ...next, activity }
  }),
  setDeviceAvailability: (deviceAvailability, deviceLastSeen) => set((state) => ({ deviceAvailability, deviceLastSeen: deviceLastSeen ?? state.deviceLastSeen })),
  setCommandAcknowledgement: (commandAcknowledgement) => set((state) => {
    const failed = commandAcknowledgement.status === 'timeout' || commandAcknowledgement.status === 'error'
    // Perintah gagal: tampilkan lagi kondisi lampu yang terakhir dilaporkan, supaya bisa dicoba ulang.
    return failed && state.deviceState ? { commandAcknowledgement, lamp: state.deviceState.lamp } : { commandAcknowledgement }
  }),
  setProtocolError: (protocolError) => set({ protocolError }),
  setConnection: (connection) => set({ connection }),
  connect: () => set((state) => ({ connectionRequest: state.connectionRequest + 1 })),
  disconnect: () => set({ connectionRequest: 0, connection: 'disconnected', ...emptyDevice() }),
  resetDevice: () => set(emptyDevice()),
  setSetting: (key, value) => set((state) => {
    const next = { ...state, [key]: value }
    if (key === 'deviceId' || key === 'brokerUrl' || key === 'deviceName') {
      persist(SETTINGS_KEY, { deviceId: next.deviceId, brokerUrl: next.brokerUrl, deviceName: next.deviceName })
    }
    return { [key]: value } as Pick<Store, typeof key>
  }),
}))
