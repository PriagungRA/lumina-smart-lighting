export type LampState = { power: boolean; brightness: number; cct: number }
export type Telemetry = {
  deviceId?: string
  voltage: number
  current: number
  power: number
  lux: number
  uptime: number
  timestamp: number
}
export type Spectrum = Record<'violet' | 'blue' | 'cyan' | 'green' | 'yellow' | 'orange' | 'red' | 'nir', number>
export type HistoryPoint = Telemetry & Omit<LampState, 'power'> & { isOn: boolean }
export type ConnectionStatus = 'connected' | 'connecting' | 'disconnected' | 'error'
export type AppMode = 'simulation' | 'hardware'
export type ActivityEvent = { id: string; label: string; detail: string; timestamp: number }
export type SensorKey = 'ina226' | 'bh1750' | 'as7341'
export type SensorStatus = 'connected' | 'disconnected' | 'stale' | 'demo' | 'error' | 'unknown'
export type SensorStatuses = Record<SensorKey, SensorStatus>
export type SensorLastSeen = Partial<Record<SensorKey, number>>
export type DeviceAvailability = 'online' | 'offline' | 'stale' | 'demo' | 'error' | 'unknown'
export type DeviceState = {
  deviceId: string
  timestamp: number
  commandId?: string
  lamp: LampState
  wwPwm?: number
  cwPwm?: number
}
export type LightingCommand = {
  command_id: string
  timestamp: number
  type: 'lighting_control'
  data: LampState
}
export type CommandAckStatus = 'idle' | 'pending' | 'acknowledged' | 'timeout' | 'error' | 'superseded'
export type CommandAcknowledgement = {
  commandId?: string
  status: CommandAckStatus
  updatedAt?: number
  detail?: string
}
