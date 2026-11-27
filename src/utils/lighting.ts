import type { LampState } from '../types'

export const cctMix = (cct: number) => {
  const boundedCct = Math.max(2700, Math.min(6500, cct))
  const cool = Math.round(((boundedCct - 2700) / (6500 - 2700)) * 100)
  return { warm: 100 - cool, cool }
}

export const presets: { name: string; cct: number; brightness: number; description: string }[] = [
  { name: 'Warm Relax', cct: 2800, brightness: 38, description: 'Soft, amber light for winding down' },
  { name: 'Reading', cct: 4200, brightness: 78, description: 'Balanced light for focused reading' },
  { name: 'Neutral', cct: 4000, brightness: 65, description: 'Comfortable everyday white' },
  { name: 'Focus', cct: 5200, brightness: 88, description: 'Crisp light for detailed work' },
  { name: 'Daylight', cct: 6500, brightness: 100, description: 'Cool daylight white' },
]

export const initialLamp: LampState = { power: true, brightness: 72, cct: 4100 }
