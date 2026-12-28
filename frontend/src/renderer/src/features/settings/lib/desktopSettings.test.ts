import { describe, expect, it } from 'vitest'
import { desktopSections, type DesktopAvailability } from './desktopSettings'

const base: DesktopAvailability = {
  autostart: undefined,
  closeToTray: undefined,
  autoUpdate: undefined,
  hasBackground: true,
  overlaySupported: false
}

describe('desktopSections', () => {
  it('sem app desktop não mostra nada', () => {
    const s = desktopSections({
      ...base,
      hasBackground: false,
      autostart: true,
      autoUpdate: true,
      overlaySupported: true
    })
    expect(s).toEqual({
      autostart: false,
      closeToTray: false,
      autoUpdate: false,
      overlay: false,
      none: true
    })
  })

  it('carregando ou não suportado: sem iniciar com o sistema, bandeja nem atualização automática', () => {
    expect(desktopSections(base).none).toBe(true)
    expect(
      desktopSections({ ...base, autostart: null, closeToTray: null, autoUpdate: null }).none
    ).toBe(true)
  })

  it('Windows: iniciar com o sistema (mesmo desligado), atualização automática e overlay', () => {
    const s = desktopSections({
      ...base,
      autostart: false,
      autoUpdate: false,
      overlaySupported: true
    })
    expect(s).toEqual({
      autostart: true,
      closeToTray: false,
      autoUpdate: true,
      overlay: true,
      none: false
    })
  })

  it('Linux: bandeja', () => {
    const s = desktopSections({ ...base, closeToTray: { enabled: true, available: false } })
    expect(s).toMatchObject({ closeToTray: true, none: false })
  })

  it('só atualização automática disponível (ex.: Linux sem bandeja com AppImage): mostra a seção', () => {
    const s = desktopSections({ ...base, autostart: null, closeToTray: null, autoUpdate: true })
    expect(s).toEqual({
      autostart: false,
      closeToTray: false,
      autoUpdate: true,
      overlay: false,
      none: false
    })
  })
})
