import { describe, expect, it } from 'vitest'
import { buildingFor } from './building'
import { MUITO, ONTEM } from './fakeStories'

describe('buildingFor', () => {
  it('uma janela por dia, acesa nos dias em que a pessoa apareceu', () => {
    const { windows } = buildingFor(MUITO.days)
    expect(windows).toHaveLength(66)
    expect(windows.filter(Boolean)).toHaveLength(MUITO.days.active.length)
    expect(windows[0]).toBe(true)
    expect(windows[3]).toBe(false)
  })

  it('casa pequena para quem tem poucos dias, prédio cheio para quem tem muitos', () => {
    expect(buildingFor(ONTEM.days)).toMatchObject({ columns: 2, scale: 0.55 })
    expect(buildingFor(MUITO.days).scale).toBe(1)
  })

  it('o ano inteiro cabe', () => {
    const { windows, columns } = buildingFor({ since: '2026-01-01', until: '2026-12-31', total: 365, active: ['2026-12-31'], newcomer: false })
    expect(windows).toHaveLength(365)
    expect(windows[364]).toBe(true)
    expect(columns).toBe(19)
  })
})
