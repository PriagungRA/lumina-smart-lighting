import { create } from 'zustand'
import type { ActivityEvent, AppMode, CommandAcknowledgement, ConnectionStatus, DeviceAvailability, DeviceState, HistoryPoint, LampState, SensorKey, SensorLastSeen, SensorStatus, SensorStatuses, Spectrum, Telemetry } from '../types'
import { initialLamp } from '../utils/lighting'
import { appendHistoryPoint, normalizeHistory } from '../utils/history'

const HISTORY_KEY = 'lumina-history'
const ACTIVITY_KEY = 'lumina-activity'
const SETTINGS_KEY = 'lumina-settings'
type SafeSettings = { deviceId?: string; brokerUrl?: string; deviceName?: string }
type Store = {
  lamp: LampState; deviceState: DeviceState | null; telemetry: Telemetry; spectrum: Spectrum; spectrumTimestamp: number; telemetryReceived: boolean; spectrumReceived: boolean; history: HistoryPoint[]; activity: ActivityEvent[]
  mode: AppMode; connection: ConnectionStatus; deviceAvailability: DeviceAvailability; deviceLastSeen?: number
  sensorStatuses: SensorStatuses; sensorLastSeen: SensorLastSeen; commandAcknowledgement: CommandAcknowledgement; protocolError: string
  deviceId: string; brokerUrl: string; username: string; password: string; deviceName: string
  commandRevision: number; connectionRequest: number
  setLamp: (patch: Partial<LampState>, options?: { activity?: boolean }) => void
  setLampFromDevice: (deviceState: DeviceState) => void
  setTelemetry: (telemetry: Telemetry) => void; setSpectrum: (spectrum: Spectrum, timestamp: number) => void
  resetReadings: () => void
  setSensorStatus: (sensor: SensorKey, status: SensorStatus, lastSeen?: number) => void
  setDeviceAvailability: (status: DeviceAvailability, lastSeen?: number) => void
  setCommandAcknowledgement: (acknowledgement: CommandAcknowledgement) => void; setProtocolError: (message: string) => void
  addHistory: (point: HistoryPoint) => void; addActivity: (label: string, detail: string, timestamp?: number) => void
  setMode: (mode: AppMode) => void; setConnection: (status: ConnectionStatus) => void; requestConnection: () => void
  setSetting: (key: 'deviceId'|'brokerUrl'|'username'|'password'|'deviceName', value: string) => void
}

function readHistory(): HistoryPoint[] {
  try {
    if (typeof window === 'undefined') return []
    const raw: unknown = JSON.parse(window.localStorage.getItem(HISTORY_KEY) || '[]')
    if (!Array.isArray(raw)) return []
    const valid = raw.filter((item): item is HistoryPoint => item && Number.isFinite(item.timestamp) &&
      Number.isFinite(item.power) && Number.isFinite(item.voltage) && Number.isFinite(item.current) &&
      Number.isFinite(item.lux) && Number.isFinite(item.brightness) && Number.isFinite(item.cct) &&
      typeof item.isOn === 'boolean')
    return normalizeHistory(valid)
  } catch { return [] }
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
    return raw.filter((item): item is ActivityEvent => item && typeof item.id === 'string' && typeof item.label === 'string' && typeof item.detail === 'string' && Number.isFinite(item.timestamp)).slice(0, 40)
  } catch { return [] }
}
function persistHistory(history: HistoryPoint[]) {
  try { window.localStorage.setItem(HISTORY_KEY, JSON.stringify(history)) } catch { /* storage may be unavailable or full */ }
}
function persistSettings(settings: SafeSettings) {
  try { window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)) } catch { /* storage may be unavailable */ }
}
function persistActivity(activity: ActivityEvent[]) {
  try { window.localStorage.setItem(ACTIVITY_KEY, JSON.stringify(activity)) } catch { /* storage may be unavailable */ }
}
function describeLamp(lamp: LampState) {
  return `${lamp.power ? 'On' : 'Off'} · ${lamp.brightness}% · ${lamp.cct.toLocaleString()} K`
}
const emptyTelemetry: Telemetry = { voltage: 0, current: 0, power: 0, lux: 0, uptime: 0, timestamp: 0 }
const emptySpectrum: Spectrum = { violet: 0, blue: 0, cyan: 0, green: 0, yellow: 0, orange: 0, red: 0, nir: 0 }
const safeSettings = readSettings()
const initialHistory = readHistory()
const initialActivity = readActivity()

export const useLuminaStore = create<Store>((set, get) => ({
  lamp: initialLamp,
  deviceState: null,
  telemetry: emptyTelemetry,
  spectrum: emptySpectrum,
  spectrumTimestamp: 0,
  telemetryReceived: false, spectrumReceived: false,
  history: initialHistory, activity: initialActivity,
  mode: 'simulation', connection: 'disconnected', deviceAvailability: 'unknown', sensorStatuses: { ina226: 'unknown', bh1750: 'unknown', as7341: 'unknown' }, sensorLastSeen: {},
  commandAcknowledgement: { status: 'idle' },
  protocolError: '',
  deviceId: safeSettings.deviceId || import.meta.env.VITE_DEVICE_ID || 'lumina-desk-01',
  brokerUrl: safeSettings.brokerUrl || import.meta.env.VITE_MQTT_URL || '',
  username: '', password: '', deviceName: safeSettings.deviceName || 'Studio Light', commandRevision: 0, connectionRequest: 0,
  setLamp: (patch, options) => set((state) => {
    const next = { ...state.lamp, ...patch }
    if (next.power === state.lamp.power && next.brightness === state.lamp.brightness && next.cct === state.lamp.cct) return state
    const activity = options?.activity ? [{ id: crypto.randomUUID(), label: 'Lighting updated', detail: describeLamp(next), timestamp: Date.now() }, ...state.activity].slice(0, 40) : state.activity
    if (options?.activity) persistActivity(activity)
    return { lamp: next, activity, commandRevision: state.commandRevision + 1 }
  }),
  setLampFromDevice: (deviceState) => set((state) => {
    const { lamp } = deviceState
    const changed = !state.deviceState || state.deviceState.lamp.power !== lamp.power || state.deviceState.lamp.brightness !== lamp.brightness || state.deviceState.lamp.cct !== lamp.cct
    const waitingForDifferentAck = state.commandAcknowledgement.status === 'pending' && deviceState.commandId !== state.commandAcknowledgement.commandId
    const activity = changed ? [{ id: crypto.randomUUID(), label: 'Device state received', detail: describeLamp(lamp), timestamp: deviceState.timestamp }, ...state.activity].slice(0, 40) : state.activity
    if (changed) persistActivity(activity)
    return { deviceState, lamp: waitingForDifferentAck ? state.lamp : lamp, activity }
  }),
  setTelemetry: (telemetry) => set({ telemetry, telemetryReceived: true }),
  setSpectrum: (spectrum, spectrumTimestamp) => set({ spectrum, spectrumTimestamp, spectrumReceived: true }),
  resetReadings: () => set({ telemetry: emptyTelemetry, spectrum: emptySpectrum, spectrumTimestamp: 0, telemetryReceived: false, spectrumReceived: false }),
  setSensorStatus: (sensor, status, lastSeen) => set((state) => ({ sensorStatuses: { ...state.sensorStatuses, [sensor]: status }, sensorLastSeen: lastSeen === undefined ? state.sensorLastSeen : { ...state.sensorLastSeen, [sensor]: lastSeen } })),
  setDeviceAvailability: (deviceAvailability, deviceLastSeen) => set((state) => ({ deviceAvailability, deviceLastSeen: deviceLastSeen ?? state.deviceLastSeen })),
  setCommandAcknowledgement: (commandAcknowledgement) => set({ commandAcknowledgement }),
  setProtocolError: (protocolError) => set({ protocolError }),
  addHistory: (point) => {
    const history = appendHistoryPoint(get().history, point)
    if (history === get().history) return
    persistHistory(history)
    set({ history })
  },
  addActivity: (label, detail, timestamp = Date.now()) => set((state) => { const activity = [{ id: crypto.randomUUID(), label, detail, timestamp }, ...state.activity].slice(0, 40); persistActivity(activity); return { activity } }),
  setMode: (mode) => set({ mode }), setConnection: (connection) => set({ connection }), requestConnection: () => set((state) => ({ connectionRequest: state.connectionRequest + 1 })),
  setSetting: (key, value) => set((state) => {
    const next = { ...state, [key]: value }
    if (key === 'deviceId' || key === 'brokerUrl' || key === 'deviceName') {
      persistSettings({ deviceId: next.deviceId, brokerUrl: next.brokerUrl, deviceName: next.deviceName })
    }
    return { [key]: value } as Pick<Store, typeof key>
  }),
}))
