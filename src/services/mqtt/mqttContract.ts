import type { DeviceAvailability, DeviceState, LampState, SensorKey, SensorStatuses, Spectrum, Telemetry } from '../../types'

export const MQTT_TOPICS = ['command', 'state', 'telemetry', 'spectrum', 'availability', 'status'] as const
export const HISTORY_LIMIT = 10_080
export const SENSOR_TIMEOUTS_MS: Record<SensorKey | 'esp32', number> = {
  ina226: 20_000,
  bh1750: 20_000,
  as7341: 30_000,
  esp32: 45_000,
}

export class MqttContractError extends Error {
  constructor(message: string) { super(message); this.name = 'MqttContractError' }
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const numeric = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

export function normalizeTimestamp(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return value < 100_000_000_000 ? value * 1000 : value
  if (typeof value === 'string') {
    const parsed = Date.parse(value)
    if (Number.isFinite(parsed) && parsed >= 0) return parsed
  }
  return undefined
}

function requireDevice(input: Record<string, unknown>, expectedDeviceId: string) {
  if (input.device_id !== expectedDeviceId) throw new MqttContractError('Payload device_id does not match the configured device')
  const timestamp = normalizeTimestamp(input.timestamp)
  if (timestamp === undefined) throw new MqttContractError('Payload requires a valid timestamp')
  return timestamp
}

export function parseStatePayload(input: unknown, expectedDeviceId: string): DeviceState {
  if (!isRecord(input)) throw new MqttContractError('State payload must be a JSON object')
  const timestamp = requireDevice(input, expectedDeviceId)
  if (typeof input.power !== 'boolean') throw new MqttContractError('State power must be boolean')
  if (!numeric(input.brightness) || input.brightness < 0 || input.brightness > 100) throw new MqttContractError('State brightness must be from 0 to 100')
  if (!numeric(input.cct) || input.cct < 2700 || input.cct > 6500) throw new MqttContractError('State CCT must be from 2700 to 6500 K')
  if (input.command_id !== undefined && (typeof input.command_id !== 'string' || !input.command_id)) throw new MqttContractError('State command_id must be a non-empty string')
  for (const key of ['ww_pwm', 'cw_pwm'] as const) {
    if (input[key] !== undefined && (!numeric(input[key]) || input[key] < 0 || input[key] > 100)) throw new MqttContractError(`${key} must be from 0 to 100`)
  }
  const lamp: LampState = { power: input.power, brightness: input.brightness, cct: input.cct }
  return {
    deviceId: expectedDeviceId, timestamp, commandId: input.command_id as string | undefined, lamp,
    wwPwm: input.ww_pwm as number | undefined, cwPwm: input.cw_pwm as number | undefined,
  }
}

export function parseTelemetryPayload(input: unknown, expectedDeviceId: string): Telemetry {
  if (!isRecord(input)) throw new MqttContractError('Telemetry payload must be a JSON object')
  const timestamp = requireDevice(input, expectedDeviceId)
  const fields = ['voltage', 'current', 'power', 'lux', 'uptime'] as const
  for (const key of fields) if (!numeric(input[key]) || input[key] < 0) throw new MqttContractError(`Telemetry ${key} must be a finite non-negative number`)
  return {
    deviceId: expectedDeviceId, timestamp,
    voltage: input.voltage as number, current: input.current as number, power: input.power as number,
    lux: input.lux as number, uptime: input.uptime as number,
  }
}

const spectrumKeys: (keyof Spectrum)[] = ['violet', 'blue', 'cyan', 'green', 'yellow', 'orange', 'red', 'nir']
export function parseSpectrumPayload(input: unknown, expectedDeviceId: string): { deviceId: string; timestamp: number; channels: Spectrum } {
  if (!isRecord(input)) throw new MqttContractError('Spectrum payload must be a JSON object')
  const timestamp = requireDevice(input, expectedDeviceId)
  const channels = isRecord(input.channels) ? input.channels : input
  const parsed = {} as Spectrum
  for (const key of spectrumKeys) {
    if (!numeric(channels[key]) || !Number.isInteger(channels[key]) || channels[key] < 0 || channels[key] > 65_535) throw new MqttContractError(`Spectrum channel ${key} must be an integer sensor count from 0 to 65535`)
    parsed[key] = channels[key] as number
  }
  return { deviceId: expectedDeviceId, timestamp, channels: parsed }
}

const availabilityValue = (value: unknown): DeviceAvailability | undefined => {
  if (value === true) return 'online'
  if (value === false) return 'offline'
  if (typeof value !== 'string') return undefined
  const normalized = value.trim().toLowerCase()
  if (normalized === 'online' || normalized === 'connected') return 'online'
  if (normalized === 'offline' || normalized === 'disconnected') return 'offline'
  if (normalized === 'stale' || normalized === 'error') return normalized
  return undefined
}

export function parseAvailabilityPayload(raw: string, expectedDeviceId: string, now = Date.now()): { status: DeviceAvailability; timestamp: number } {
  const plain = availabilityValue(raw)
  if (plain) return { status: plain, timestamp: now }
  let input: unknown
  try { input = JSON.parse(raw) } catch { throw new MqttContractError('Availability must be online/offline text or JSON') }
  if (!isRecord(input)) throw new MqttContractError('Availability JSON must be an object')
  if (input.device_id !== undefined && input.device_id !== expectedDeviceId) throw new MqttContractError('Availability device_id does not match')
  const status = availabilityValue(input.availability ?? input.status ?? input.state ?? input.online)
  if (!status) throw new MqttContractError('Availability JSON has no valid online/offline state')
  const timestamp = input.timestamp === undefined ? now : normalizeTimestamp(input.timestamp)
  if (timestamp === undefined) throw new MqttContractError('Availability timestamp is invalid')
  return { status, timestamp }
}

export function parseStatusPayload(raw: string, expectedDeviceId: string, now = Date.now()): { timestamp: number; deviceAvailability?: DeviceAvailability; sensors: Partial<SensorStatuses> } {
  let input: unknown
  try { input = JSON.parse(raw) } catch { throw new MqttContractError('Status payload must be JSON') }
  if (!isRecord(input)) throw new MqttContractError('Status payload must be a JSON object')
  if (input.device_id !== undefined && input.device_id !== expectedDeviceId) throw new MqttContractError('Status device_id does not match')
  const timestamp = input.timestamp === undefined ? now : normalizeTimestamp(input.timestamp)
  if (timestamp === undefined) throw new MqttContractError('Status timestamp is invalid')
  const deviceAvailability = availabilityValue(input.availability ?? input.device_availability)
  const sensorInput = isRecord(input.sensors) ? input.sensors : {}
  const sensors: Partial<SensorStatuses> = {}
  const keys: SensorKey[] = ['ina226', 'bh1750', 'as7341']
  for (const key of keys) {
    if (sensorInput[key] === undefined) continue
    const status = availabilityValue(sensorInput[key])
    if (!status) throw new MqttContractError(`Invalid ${key} status`)
    sensors[key] = status === 'online' ? 'connected' : status === 'offline' ? 'disconnected' : status
  }
  if (!deviceAvailability && Object.keys(sensors).length === 0) throw new MqttContractError('Status payload contains no recognized status')
  return { timestamp, deviceAvailability, sensors }
}
