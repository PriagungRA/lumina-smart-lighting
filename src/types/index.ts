export type LampState = { power: boolean; brightness: number; cct: number }
export type ConnectionStatus = 'connected' | 'connecting' | 'disconnected' | 'error'
export type ActivityEvent = { id: string; label: string; detail: string; timestamp: number }
export type DeviceAvailability = 'online' | 'offline' | 'stale' | 'error' | 'unknown'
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
