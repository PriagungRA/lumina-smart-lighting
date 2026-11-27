import type { HistoryPoint, LampState, Spectrum, Telemetry } from '../../types'
import { cctMix } from '../../utils/lighting'

export type SimulationSample = { telemetry: Telemetry; spectrum: Spectrum }
export type SimulationConfig = { nominalVoltage?: number; maxPowerWatts?: number }

export class SimulationService {
  private startedAt = Date.now()
  private readonly nominalVoltage: number
  private readonly maxPowerWatts: number

  constructor(config: SimulationConfig = {}) {
    this.nominalVoltage = config.nominalVoltage ?? 24
    this.maxPowerWatts = config.maxPowerWatts ?? 24
    if (!Number.isFinite(this.nominalVoltage) || this.nominalVoltage <= 0) throw new Error('Simulation nominal voltage must be positive')
    if (!Number.isFinite(this.maxPowerWatts) || this.maxPowerWatts < 0) throw new Error('Simulation maximum LED power must be non-negative')
  }

  sample(lamp: LampState, now = Date.now()): SimulationSample {
    const on = lamp.power
    const brightness = on ? Math.max(0, Math.min(100, lamp.brightness)) / 100 : 0
    const voltage = +(this.nominalVoltage + Math.sin(now / 31_000) * Math.min(0.04, this.nominalVoltage * 0.002)).toFixed(2)
    const modeledPower = this.maxPowerWatts * brightness
    const current = voltage > 0 ? modeledPower / voltage : 0
    const telemetry: Telemetry = {
      voltage, current: +current.toFixed(4), power: +(voltage * +current.toFixed(4)).toFixed(3),
      lux: on ? Math.max(0, Math.round(22 + brightness * 460 + Math.sin(now / 23_000) * 5)) : 0,
      uptime: Math.floor((now - this.startedAt) / 1000), timestamp: now,
    }

    const { warm, cool } = cctMix(lamp.cct)
    const intensity = brightness
    const spectrum: Spectrum = on ? {
      violet: Math.round(intensity * (7 + cool * 0.17)),
      blue: Math.round(intensity * (16 + cool * 0.34)),
      cyan: Math.round(intensity * (30 + cool * 0.25)),
      green: Math.round(intensity * 48),
      yellow: Math.round(intensity * (24 + warm * 0.33)),
      orange: Math.round(intensity * (12 + warm * 0.45)),
      red: Math.round(intensity * (8 + warm * 0.4)),
      nir: Math.round(intensity * 4),
    } : { violet: 0, blue: 0, cyan: 0, green: 0, yellow: 0, orange: 0, red: 0, nir: 0 }

    return { telemetry, spectrum }
  }

  historyPoint(lamp: LampState, sample: SimulationSample): HistoryPoint {
    return { ...sample.telemetry, brightness: lamp.brightness, cct: lamp.cct, isOn: lamp.power }
  }
}
