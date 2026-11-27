import { describe, expect, it } from 'vitest'
import { linkState } from './linkState'

describe('link state', () => {
  it('allows control only when the lamp is online and has reported its state', () => {
    expect(linkState(true, 'connected', 'online', true).ready).toBe(true)
    expect(linkState(true, 'connected', 'online', false).ready).toBe(false)
    expect(linkState(true, 'connected', 'stale', true).ready).toBe(false)
    expect(linkState(true, 'disconnected', 'online', true).ready).toBe(false)
    expect(linkState(false, 'connected', 'online', true).ready).toBe(false)
  })
  it('separates broker problems from lamp problems', () => {
    expect(linkState(true, 'error', 'unknown', false).label).toBe('Connection error')
    expect(linkState(true, 'connected', 'offline', true).label).toBe('Lamp offline')
  })
})
