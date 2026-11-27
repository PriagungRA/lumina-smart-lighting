import type { LampState } from '../types'

export const cctMix = (cct: number) => {
  const boundedCct = Math.max(2700, Math.min(6500, cct))
  const cool = Math.round(((boundedCct - 2700) / (6500 - 2700)) * 100)
  return { warm: 100 - cool, cool }
}

/** Titik warna untuk tampilan: hangat, netral, dingin. */
const colorStops: [number, number[]][] = [[2700, [255, 154, 56]], [4000, [255, 214, 153]], [6500, [180, 214, 255]]]

export function lightColor(cct: number) {
  const bounded = Math.max(2700, Math.min(6500, cct))
  const upper = bounded <= 4000 ? 1 : 2
  const [fromKelvin, from] = colorStops[upper - 1]
  const [toKelvin, to] = colorStops[upper]
  const ratio = (bounded - fromKelvin) / (toKelvin - fromKelvin)
  return `rgb(${from.map((value, index) => Math.round(value + (to[index] - value) * ratio)).join(', ')})`
}

export const colorName = (cct: number) => cct < 3400 ? 'Warm white' : cct < 5000 ? 'Natural white' : 'Cool white'

export const describeLamp= (lamp: LampState) => `${lamp.power ? 'On' : 'Off'} · ${lamp.brightness}% · ${lamp.cct.toLocaleString()} K`

/** Sama dengan tiga tombol fisik di lampu. */
export const colorButtons = [
  { name: 'Warm', cct: 2700 },
  { name: 'Natural', cct: 4000 },
  { name: 'Cool', cct: 6500 },
]

export const presets: { name: string; cct: number; brightness: number }[] = [
  { name: 'Warm Relax', cct: 2800, brightness: 38 },
  { name: 'Reading', cct: 4200, brightness: 78 },
  { name: 'Neutral', cct: 4000, brightness: 65 },
  { name: 'Focus', cct: 5200, brightness: 88 },
  { name: 'Daylight', cct: 6500, brightness: 100 },
]

/** Nilai sebelum lampu melapor; sama dengan kondisi awal firmware. */
export const initialLamp: LampState = { power: false, brightness: 30, cct: 4000 }
