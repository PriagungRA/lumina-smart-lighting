import type { ConnectionStatus, DeviceAvailability } from '../types'

export type LinkState = { ready: boolean; tone: 'ok' | 'wait' | 'bad' | 'idle'; label: string; hint: string }

/** Menggabungkan status broker dan ESP32 menjadi satu status untuk pengguna. */
export function linkState(requested: boolean, connection: ConnectionStatus, device: DeviceAvailability, hasState: boolean): LinkState {
  if (!requested) return { ready: false, tone: 'idle', label: 'Not connected', hint: 'Connect to your broker to control the lamp.' }
  if (connection === 'error') return { ready: false, tone: 'bad', label: 'Connection error', hint: 'Check the broker URL, username, password and your internet.' }
  if (connection !== 'connected') return { ready: false, tone: 'wait', label: 'Connecting', hint: 'Connecting to the broker…' }
  if (device === 'offline' || device === 'stale' || device === 'error') return { ready: false, tone: 'bad', label: 'Lamp offline', hint: 'Check that the ESP32 is powered and its Wi-Fi has internet.' }
  if (device !== 'online' || !hasState) return { ready: false, tone: 'wait', label: 'Waiting for lamp', hint: 'Broker connected. If this stays, check the lamp and the Device ID.' }
  return { ready: true, tone: 'ok', label: 'Lamp online', hint: '' }
}
