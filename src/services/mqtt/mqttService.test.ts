import { EventEmitter } from 'node:events'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mqttMock = vi.hoisted(() => ({ connect: vi.fn() }))
vi.mock('mqtt', () => ({ default: { connect: mqttMock.connect } }))

import { LuminaMqttService, type MqttHandlers } from './mqttService'

class MockClient extends EventEmitter {
  connected = false
  subscriptions: unknown[] = []
  publishes: { topic: string; payload: string; options: unknown }[] = []
  subscribe(topic: unknown, callback?: (error?: Error | null) => void) { this.subscriptions.push(topic); callback?.(null); return this }
  publish(topic: string, payload: string, options: unknown, callback?: (error?: Error | null) => void) { this.publishes.push({ topic, payload, options }); callback?.(null); return this }
  end() { this.connected = false; return this }
  send(topic: string, data: unknown) { this.emit('message', topic, Buffer.from(typeof data === 'string' ? data : JSON.stringify(data))) }
}

const makeHandlers = (): MqttHandlers => ({
  onStatus: vi.fn(), onState: vi.fn(), onTelemetry: vi.fn(), onSpectrum: vi.fn(), onAvailability: vi.fn(),
  onDeviceStatus: vi.fn(), onSensorStatus: vi.fn(), onCommandAcknowledgement: vi.fn(), onProtocolError: vi.fn(),
})
const config = { url: 'ws://localhost:9001/mqtt', deviceId: 'desk' }
const state = (timestamp: number, command_id?: string) => ({ device_id: 'desk', timestamp, command_id, power: true, brightness: 50, cct: 4000 })

describe('MQTT service transport behavior (isolated mock)', () => {
  let client: MockClient
  let service: LuminaMqttService
  let handlers: MqttHandlers
  beforeEach(() => {
    vi.useRealTimers()
    client = new MockClient(); service = new LuminaMqttService(); handlers = makeHandlers()
    mqttMock.connect.mockReturnValue(client)
    service.connect(config, handlers)
    client.connected = true; client.emit('connect')
  })

  it('subscribes once per reconnect and keeps availability independent of broker state', () => {
    expect(client.subscriptions).toHaveLength(1)
    client.send('lumina/desk/availability', 'online')
    client.send('lumina/desk/availability', 'offline')
    expect(handlers.onAvailability).toHaveBeenLastCalledWith('offline', expect.any(Number))
    expect(handlers.onStatus).toHaveBeenLastCalledWith('connected')
    client.emit('offline'); client.emit('reconnect'); client.connected = true; client.emit('connect')
    expect(client.subscriptions).toHaveLength(2)
    expect(mqttMock.connect.mock.calls[0][1]).toMatchObject({ resubscribe: false })
  })

  it('publishes a QoS 1 command and acknowledges only a matching state command_id', () => {
    const id = service.publishCommand('desk', { power: true, brightness: 50, cct: 4000 }, { onCommandAcknowledgement: handlers.onCommandAcknowledgement }, { throttleMs: 0, ackTimeoutMs: 1000 })
    expect(client.publishes).toHaveLength(1)
    expect(client.publishes[0]).toMatchObject({ topic: 'lumina/desk/command', options: { qos: 1, retain: false } })
    expect(JSON.parse(client.publishes[0].payload)).toMatchObject({ command_id: id, type: 'lighting_control', data: { brightness: 50 } })
    client.send('lumina/desk/state', state(Date.now(), 'different-id'))
    expect(handlers.onCommandAcknowledgement).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'pending', commandId: id }))
    client.send('lumina/desk/state', state(Date.now() + 1, id))
    expect(handlers.onCommandAcknowledgement).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'acknowledged', commandId: id }))
    service.disconnect()
  })

  it('reports timeout when no matching state acknowledgement arrives', () => {
    vi.useFakeTimers()
    const id = service.publishCommand('desk', { power: true, brightness: 50, cct: 4000 }, { onCommandAcknowledgement: handlers.onCommandAcknowledgement }, { throttleMs: 0, ackTimeoutMs: 50 })
    vi.advanceTimersByTime(51)
    expect(handlers.onCommandAcknowledgement).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'timeout', commandId: id }))
    service.disconnect(); vi.useRealTimers()
  })

  it('throttles rapid slider commands and marks replaced commands superseded', () => {
    vi.useFakeTimers()
    const ack = { onCommandAcknowledgement: handlers.onCommandAcknowledgement }
    const first = service.publishCommand('desk', { power: true, brightness: 20, cct: 4000 }, ack, { throttleMs: 0 })
    const second = service.publishCommand('desk', { power: true, brightness: 30, cct: 4000 }, ack, { throttleMs: 100 })
    const latest = service.publishCommand('desk', { power: true, brightness: 40, cct: 4000 }, ack, { throttleMs: 100 })
    expect(client.publishes).toHaveLength(1)
    expect(handlers.onCommandAcknowledgement).toHaveBeenCalledWith(expect.objectContaining({ commandId: first, status: 'superseded' }))
    expect(handlers.onCommandAcknowledgement).toHaveBeenCalledWith(expect.objectContaining({ commandId: second, status: 'superseded' }))
    vi.advanceTimersByTime(101)
    expect(client.publishes).toHaveLength(2)
    expect(JSON.parse(client.publishes[1].payload).data.brightness).toBe(40)
    expect(handlers.onCommandAcknowledgement).toHaveBeenCalledWith(expect.objectContaining({ commandId: latest, status: 'pending' }))
    service.disconnect(); vi.useRealTimers()
  })

  it('returns a command error for values outside the contract', () => {
    service.publishCommand('desk', { power: true, brightness: 101, cct: 4000 }, { onCommandAcknowledgement: handlers.onCommandAcknowledgement })
    expect(handlers.onCommandAcknowledgement).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'error' }))
    expect(client.publishes).toHaveLength(0)
  })

  it('reports malformed payloads and ignores old telemetry timestamps', () => {
    client.send('lumina/desk/telemetry', '{broken-json')
    client.send('lumina/desk/telemetry', { device_id: 'desk', timestamp: Date.now(), voltage: -1, current: 1, power: 0, lux: 0, uptime: 1 })
    expect(handlers.onProtocolError).toHaveBeenCalled()
    const good = { device_id: 'desk', timestamp: Date.now(), voltage: 24, current: 1, power: 24, lux: 400, uptime: 5 }
    client.send('lumina/desk/telemetry', good)
    client.send('lumina/desk/telemetry', { ...good, timestamp: good.timestamp - 1 })
    expect(handlers.onTelemetry).toHaveBeenCalledTimes(1)
    client.send('lumina/desk/status', { device_id: 'desk', timestamp: Date.now() + 1, sensors: { ina226: 'online' } })
    expect(handlers.onSensorStatus).toHaveBeenCalledWith('ina226', 'connected', expect.any(Number))
  })

  it('preserves connection errors when close follows an error event', () => {
    client.emit('error', new Error('connection failed'))
    client.emit('close')
    expect(handlers.onStatus).toHaveBeenLastCalledWith('error')
  })

  it('treats a close before the first successful connect as a connection error', () => {
    const initialClient = new MockClient()
    const initialHandlers = makeHandlers()
    mqttMock.connect.mockReturnValueOnce(initialClient)
    const initialService = new LuminaMqttService()
    initialService.connect(config, initialHandlers)
    initialClient.emit('close')
    expect(initialHandlers.onStatus).toHaveBeenLastCalledWith('error')
    initialService.disconnect()
  })
})
