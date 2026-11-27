import mqtt, { type IClientOptions, type MqttClient } from 'mqtt'
import type { CommandAcknowledgement, ConnectionStatus, DeviceAvailability, DeviceState, LampState, SensorKey, SensorStatus, SensorStatuses, Spectrum, Telemetry } from '../../types'
import { MQTT_TOPICS, parseAvailabilityPayload, parseSpectrumPayload, parseStatePayload, parseStatusPayload, parseTelemetryPayload } from './mqttContract'

export type MqttConfig = { url: string; username?: string; password?: string; deviceId: string; commandAckTimeoutMs?: number }
export type MqttHandlers = {
  onStatus: (status: ConnectionStatus) => void
  onState: (state: DeviceState) => void
  onTelemetry: (data: Telemetry) => void
  onSpectrum: (data: { deviceId: string; timestamp: number; channels: Spectrum }) => void
  onAvailability: (status: DeviceAvailability, timestamp: number) => void
  onDeviceStatus: (data: { timestamp: number; deviceAvailability?: DeviceAvailability; sensors: Partial<SensorStatuses> }) => void
  onSensorStatus: (sensor: SensorKey, status: SensorStatus, timestamp: number) => void
  onCommandAcknowledgement: (acknowledgement: CommandAcknowledgement) => void
  onProtocolError: (message: string) => void
}
const CONTROL_QOS = new Set(['state', 'availability', 'status'])
const commandId = () => globalThis.crypto?.randomUUID?.() ?? `lumina-${Date.now()}-${Math.random().toString(36).slice(2)}`

/** MQTT.js is used with a browser WebSocket endpoint (ws:// or wss://). */
export class LuminaMqttService {
  private client?: MqttClient
  private lastCommandAt = 0
  private pendingPublish?: ReturnType<typeof setTimeout>
  private ackTimeout?: ReturnType<typeof setTimeout>
  private pendingCommandId?: string
  private generation = 0
  private lastStateTimestamp = 0
  private lastTelemetryTimestamp = 0
  private lastSpectrumTimestamp = 0
  private lastAvailabilityTimestamp = 0
  private lastStatusTimestamp = 0

  connect(config: MqttConfig, handlers: MqttHandlers) {
    this.disconnect()
    const generation = ++this.generation
    if (!/^wss?:\/\//i.test(config.url) || !/^[A-Za-z0-9_-]+$/.test(config.deviceId)) {
      handlers.onStatus('error')
      return
    }
    handlers.onStatus('connecting')
    const root = `lumina/${config.deviceId}`
    const options: IClientOptions = {
      username: config.username || undefined,
      password: config.password || undefined,
      reconnectPeriod: 3000,
      connectTimeout: 10_000,
      clean: true,
      resubscribe: false,
    }
    try {
      const client = mqtt.connect(config.url, options)
      this.client = client
      let sawConnectionError = false
      let hasConnected = false
      client.on('connect', () => {
        if (generation !== this.generation) return
        sawConnectionError = false
        hasConnected = true
        const topics = Object.fromEntries(MQTT_TOPICS.filter((topic) => topic !== 'command').map((topic) => [`${root}/${topic}`, { qos: CONTROL_QOS.has(topic) ? 1 : 0 }]))
        client.subscribe(topics as import('mqtt').ISubscriptionMap, (error) => {
          if (generation === this.generation && error) handlers.onStatus('error')
        })
        handlers.onStatus('connected')
      })
      client.on('reconnect', () => { if (generation === this.generation) { sawConnectionError = false; handlers.onStatus('connecting') } })
      client.on('offline', () => { if (generation === this.generation && !sawConnectionError) handlers.onStatus(hasConnected ? 'disconnected' : 'error') })
      client.on('close', () => { if (generation === this.generation) handlers.onStatus(sawConnectionError || !hasConnected ? 'error' : 'disconnected') })
      client.on('error', () => { if (generation === this.generation) { sawConnectionError = true; handlers.onStatus('error') } })
      client.on('message', (topic, payload) => {
        if (generation !== this.generation) return
        const raw = payload.toString()
        try {
          if (topic === `${root}/availability`) {
            const message = parseAvailabilityPayload(raw, config.deviceId)
            if (message.timestamp < this.lastAvailabilityTimestamp) return
            this.lastAvailabilityTimestamp = message.timestamp
            handlers.onAvailability(message.status, message.timestamp)
            return
          }
          if (topic === `${root}/status`) {
            const message = parseStatusPayload(raw, config.deviceId)
            if (message.timestamp <= this.lastStatusTimestamp) return
            this.lastStatusTimestamp = message.timestamp
            handlers.onDeviceStatus(message)
            for (const [sensor, status] of Object.entries(message.sensors) as [SensorKey, SensorStatus][]) handlers.onSensorStatus(sensor, status, message.timestamp)
            return
          }
          const data: unknown = JSON.parse(raw)
          if (topic === `${root}/state`) {
            const state = parseStatePayload(data, config.deviceId)
            if (state.timestamp <= this.lastStateTimestamp) return
            this.lastStateTimestamp = state.timestamp
            handlers.onState(state)
            if (state.commandId && state.commandId === this.pendingCommandId) this.acknowledge(state.commandId, handlers)
          } else if (topic === `${root}/telemetry`) {
            const telemetry = parseTelemetryPayload(data, config.deviceId)
            if (telemetry.timestamp <= this.lastTelemetryTimestamp) return
            this.lastTelemetryTimestamp = telemetry.timestamp
            handlers.onTelemetry(telemetry)
          } else if (topic === `${root}/spectrum`) {
            const spectrum = parseSpectrumPayload(data, config.deviceId)
            if (spectrum.timestamp <= this.lastSpectrumTimestamp) return
            this.lastSpectrumTimestamp = spectrum.timestamp
            handlers.onSpectrum(spectrum)
          }
        } catch (error) {
          handlers.onProtocolError(error instanceof Error ? error.message : 'Invalid MQTT payload')
        }
      })
    } catch {
      handlers.onStatus('error')
      this.client = undefined
    }
  }

  publishCommand(deviceId: string, lamp: LampState, handlers: Pick<MqttHandlers, 'onCommandAcknowledgement'>, options: { throttleMs?: number; ackTimeoutMs?: number } = {}): string {
    const id = commandId()
    if (!Number.isFinite(lamp.brightness) || lamp.brightness < 0 || lamp.brightness > 100 || !Number.isFinite(lamp.cct) || lamp.cct < 2700 || lamp.cct > 6500) {
      handlers.onCommandAcknowledgement({ commandId: id, status: 'error', updatedAt: Date.now(), detail: 'Brightness/CCT outside command limits' })
      return id
    }
    if (!this.client?.connected) {
      handlers.onCommandAcknowledgement({ commandId: id, status: 'error', updatedAt: Date.now(), detail: 'MQTT broker is not connected' })
      return id
    }
    if (this.pendingCommandId) handlers.onCommandAcknowledgement({ commandId: this.pendingCommandId, status: 'superseded', updatedAt: Date.now(), detail: 'Replaced by a newer command' })
    if (this.pendingPublish) clearTimeout(this.pendingPublish)
    if (this.ackTimeout) clearTimeout(this.ackTimeout)
    this.pendingCommandId = id
    handlers.onCommandAcknowledgement({ commandId: id, status: 'pending', updatedAt: Date.now() })
    const payload = JSON.stringify({ command_id: id, timestamp: Date.now(), type: 'lighting_control', data: lamp })
    const send = () => {
      this.pendingPublish = undefined
      const client = this.client
      if (!client?.connected) {
        this.failCommand(id, 'MQTT disconnected before command publish', handlers)
        return
      }
      client.publish(`lumina/${deviceId}/command`, payload, { qos: 1, retain: false }, (error) => {
        if (error) { this.failCommand(id, 'MQTT broker rejected command publish', handlers); return }
        this.lastCommandAt = Date.now()
        this.ackTimeout = setTimeout(() => this.failCommand(id, 'No device state acknowledgement received before timeout', handlers, 'timeout'), options.ackTimeoutMs ?? 5000)
      })
    }
    const elapsed = Date.now() - this.lastCommandAt
    const throttle = options.throttleMs ?? 120
    if (elapsed >= throttle) send()
    else this.pendingPublish = setTimeout(send, throttle - elapsed)
    return id
  }

  private acknowledge(id: string, handlers: Pick<MqttHandlers, 'onCommandAcknowledgement'>) {
    if (this.pendingCommandId !== id) return
    if (this.ackTimeout) clearTimeout(this.ackTimeout)
    this.ackTimeout = undefined
    this.pendingCommandId = undefined
    handlers.onCommandAcknowledgement({ commandId: id, status: 'acknowledged', updatedAt: Date.now() })
  }

  private failCommand(id: string, detail: string, handlers: Pick<MqttHandlers, 'onCommandAcknowledgement'>, status: 'error' | 'timeout' = 'error') {
    if (this.pendingCommandId !== id) return
    if (this.ackTimeout) clearTimeout(this.ackTimeout)
    this.ackTimeout = undefined
    this.pendingCommandId = undefined
    handlers.onCommandAcknowledgement({ commandId: id, status, updatedAt: Date.now(), detail })
  }

  disconnect() {
    this.generation += 1
    if (this.pendingPublish) clearTimeout(this.pendingPublish)
    if (this.ackTimeout) clearTimeout(this.ackTimeout)
    this.pendingPublish = undefined
    this.ackTimeout = undefined
    this.pendingCommandId = undefined
    this.client?.end(true)
    this.client = undefined
    this.lastStateTimestamp = 0
    this.lastTelemetryTimestamp = 0
    this.lastSpectrumTimestamp = 0
    this.lastAvailabilityTimestamp = 0
    this.lastStatusTimestamp = 0
  }
}
