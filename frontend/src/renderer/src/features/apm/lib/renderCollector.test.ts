import { describe, expect, it } from 'vitest'
import {
  bucketIndexFor,
  MAX_SAMPLES,
  normalizePhase,
  RENDER_BOUNDS,
  RenderCollector,
  sanitizeRoutePattern
} from './renderCollector'

describe('renderCollector', () => {
  it('calcula baldes e normaliza rotas', () => {
    expect(bucketIndexFor(-1)).toBe(0)
    expect(bucketIndexFor(1)).toBe(0)
    expect(bucketIndexFor(20)).toBe(5)
    expect(bucketIndexFor(5000)).toBe(RENDER_BOUNDS.length)
    expect(normalizePhase('mount')).toBe('mount')
    expect(normalizePhase('nested-update')).toBe('update')
    expect(
      sanitizeRoutePattern('/servers/12345678-1234-1234-1234-1234567890ab/channels/42?tab=1')
    ).toBe('/servers/:id/channels/:id')
    expect(sanitizeRoutePattern('')).toBe('/')
  })

  it('agrega janelas, mantem as amostras mais lentas e zera no flush', () => {
    const c = new RenderCollector()
    expect(c.hasData()).toBe(false)
    expect(c.takeBatch('s1', 'web', '0.8.0')).toBeNull()

    c.record('AppShell', 'mount', 8, 12, '/friends')
    for (let i = 0; i < MAX_SAMPLES + 5; i++) {
      c.record('AppShell', 'update', i + 1, 20, '/dm/99')
    }
    expect(c.hasData()).toBe(true)

    const batch = c.takeBatch('s1', 'web', '0.8.0')
    expect(batch).not.toBeNull()
    expect(batch?.windows).toHaveLength(2)
    expect(batch?.samples).toHaveLength(MAX_SAMPLES)
    expect(Math.max(...(batch?.samples.map((s) => s.actual_ms) ?? []))).toBe(MAX_SAMPLES + 5)
    expect(c.hasData()).toBe(false)
  })
})
