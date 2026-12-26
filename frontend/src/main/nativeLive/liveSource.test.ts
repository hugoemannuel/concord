import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ app: {}, ipcMain: {} }))

import {
  CHOICE_TTL_MS,
  LiveSourceGrant,
  RESUME_TTL_MS,
  screenIndexFromSourceId,
  toNativeSource,
  type HeldSource
} from './liveSource'

const GAME: HeldSource = { id: 'window:42:0', source: { kind: 'window', hwnd: 42 } }
const SCREEN: HeldSource = { id: 'screen:1:0', source: { kind: 'screen', index: 1 } }

describe('toNativeSource', () => {
  it('janela vira hwnd; tela vira o índice e o retângulo em pixels físicos', () => {
    const bounds = { x: -1920, y: 0, width: 1920, height: 1080 }
    expect(toNativeSource('window:6489990:0', null)).toEqual({ kind: 'window', hwnd: 6489990 })
    expect(toNativeSource('screen:1:0', bounds)).toEqual({ kind: 'screen', index: 1, bounds })
    expect(toNativeSource('screen:0:0', null)).toEqual({ kind: 'screen', index: 0 })
    expect(toNativeSource('tab:3', null)).toBeNull()
    expect(screenIndexFromSourceId('window:3:0')).toBeNull()
  })
})

describe('LiveSourceGrant', () => {
  const setup = (): { grant: LiveSourceGrant; pass: (ms: number) => void } => {
    let now = 1000
    return { grant: new LiveSourceGrant(() => now), pass: (ms) => (now += ms) }
  }

  it('sem escolha não há fonte; a escolha vale uma vez só e por pouco tempo', () => {
    const { grant, pass } = setup()
    expect(grant.take()).toBeNull()
    grant.choose(GAME)
    expect(grant.take()).toEqual(GAME)
    expect(grant.take()).toBeNull()
    grant.choose(SCREEN)
    pass(CHOICE_TTL_MS + 1)
    expect(grant.take()).toBeNull()
  })

  it('a mesma live continua com a mesma fonte enquanto está no ar', () => {
    const { grant, pass } = setup()
    expect(grant.again()).toBeNull()
    grant.choose(GAME)
    grant.take()
    pass(3_600_000)
    expect(grant.again()).toEqual(GAME)
  })

  it('depois de cair vale por pouco tempo; depois de parar, nunca', () => {
    const { grant, pass } = setup()
    grant.choose(GAME)
    grant.take()
    grant.dropped()
    expect(grant.again()).toEqual(GAME)
    grant.dropped()
    pass(RESUME_TTL_MS + 1)
    expect(grant.again()).toBeNull()

    grant.choose(GAME)
    grant.take()
    grant.clear()
    expect(grant.again()).toBeNull()
    expect(grant.handOver()).toBeNull()
  })

  it('a reserva leva a escolha não usada ou a que caiu, uma vez só', () => {
    const { grant } = setup()
    grant.choose(SCREEN)
    expect(grant.handOver()).toEqual(SCREEN)
    expect(grant.handOver()).toBeNull()
    grant.choose(GAME)
    grant.take()
    grant.dropped()
    expect(grant.handOver()).toEqual(GAME)
    expect(grant.again()).toBeNull()
  })
})
