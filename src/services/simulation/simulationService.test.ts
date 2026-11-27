import { describe, expect, it } from 'vitest'
import { SimulationService } from './simulationService'

describe('24V simulation model', () => {
  const simulation = new SimulationService({ nominalVoltage: 24, maxPowerWatts: 24 })
  it('keeps power consistent with voltage and current', () => {
    const sample = simulation.sample({ power: true, brightness: 75, cct: 4000 }, 100_000)
    expect(sample.telemetry.power).toBeCloseTo(sample.telemetry.voltage * sample.telemetry.current, 2)
    expect(sample.telemetry.voltage).toBeCloseTo(24, 0)
  })
  it('turns simulated outputs off with the lamp', () => {
    const sample = simulation.sample({ power: false, brightness: 80, cct: 5000 }, 100_000)
    expect(sample.telemetry.power).toBe(0)
    expect(sample.telemetry.current).toBe(0)
    expect(sample.telemetry.lux).toBe(0)
    expect(Object.values(sample.spectrum).every((value) => value === 0)).toBe(true)
  })
  it('changes spectral response with color temperature', () => {
    const warm = simulation.sample({ power: true, brightness: 100, cct: 2700 }, 100_000).spectrum
    const cool = simulation.sample({ power: true, brightness: 100, cct: 6500 }, 100_000).spectrum
    expect(warm.orange).toBeGreaterThan(cool.orange)
    expect(cool.blue).toBeGreaterThan(warm.blue)
  })
})
