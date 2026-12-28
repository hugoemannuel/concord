import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { XpPauseReason } from '../lib/xpPause'

const state = vi.hoisted(() => ({
  me: null as null | {
    level: number
    xp_into_level: number
    xp_for_next: number
    voice_seconds: number
  },
  boost: 100
}))
vi.mock('../store/levelStore', () => ({
  useLevelStore: <T,>(pick: (s: { me: typeof state.me }) => T): T => pick({ me: state.me })
}))
vi.mock('../hooks/useMyBoost', () => ({ useMyBoostPercent: () => state.boost }))

import VoiceXPBar from './VoiceXPBar'

const render = (pauseReason: XpPauseReason | null = null): string =>
  renderToStaticMarkup(<VoiceXPBar pauseReason={pauseReason} />)
const count = (html: string, needle: string): number => html.split(needle).length - 1

describe('VoiceXPBar', () => {
  beforeEach(() => {
    state.me = { level: 12, xp_into_level: 40, xp_for_next: 100, voice_seconds: 3600 }
    state.boost = 100
  })

  it('sem dados do usuário, não desenha nada', () => {
    state.me = null
    expect(render()).toBe('')
  })

  it('a barra toda é um botão que abre a explicação, já descrito pelo essencial', () => {
    const html = render('afk')
    expect(html).toContain('aria-label="Como funciona o seu XP"')
    expect(html).toContain('aria-expanded="false"')
    const id = /aria-describedby="([^"]+)"/.exec(html)?.[1]
    expect(html).toContain(
      `<span id="${id}" hidden="">XP pausado: 10 minutos sem falar. É só falar para voltar a ganhar. Faltam 60 XP para o nível 13.</span>`
    )
    // A explicação substitui a dica do sistema: as duas juntas ficariam uma sobre a outra.
    expect(html).not.toMatch(/ title="[^"]*de call no total/)
  })

  it('sem buff: nível, XP e pulso ativo, sem rank, brilho nem brasas', () => {
    const html = render()
    expect(html).toContain('Nível 12')
    expect(html).toContain('40/100 XP')
    expect(html).toContain('xp-bar-earning')
    expect(html).toContain('data-earning="true"')
    expect(html).not.toContain('boost-letter')
    expect(html).not.toContain('boost-shine')
    expect(html).not.toContain('boost-ember')
  })

  it('com 0% de XP e ganhando, garante largura mínima para o pulso aparecer', () => {
    state.me = { level: 12, xp_into_level: 0, xp_for_next: 100, voice_seconds: 3600 }
    const html = render(null)
    expect(html).toContain('min-width:6px')
    expect(html).toContain('xp-bar-earning')
  })

  it.each([
    [125, 'Dope!', 'x1.25'],
    [150, 'Crazy!', 'x1.5'],
    [175, 'Blast!', 'x1.75'],
    [200, 'Alright!', 'x2.0']
  ])('%i%%: rank com brilho e sem brasas', (percent, text, label) => {
    state.boost = percent
    const html = render()
    expect(html).toContain(text)
    expect(html).toContain(label)
    expect(count(html, 'class="boost-shine ')).toBe(1)
    expect(count(html, 'boost-ember ')).toBe(0)
  })

  it('SS solta 4 brasas e SSS solta 7', () => {
    state.boost = 300
    expect(count(render(), 'boost-ember ')).toBe(4)
    state.boost = 400
    expect(count(render(), 'boost-ember ')).toBe(7)
  })

  it('o brilho acompanha o rank', () => {
    state.boost = 125
    expect(render()).toContain('--boost-shine-ms:3200ms')
    state.boost = 400
    expect(render()).toContain('--boost-shine-ms:800ms')
  })

  it.each([
    ['muted', 'XP pausado (mutado)'],
    ['no_listeners', 'XP pausado (sem ouvintes)'],
    ['afk', 'XP pausado (inativo)'],
    ['calling', 'XP pausado']
  ] as const)('pausado (%s): texto certo, cinza, sem pulso, brilho nem brasas', (reason, label) => {
    state.boost = 400
    const html = render(reason)
    expect(html).toContain(label)
    expect(html).toContain('data-paused="true"')
    expect(html).toContain('data-earning="false"')
    expect(html).toContain('#4b5563')
    expect(html).not.toContain('xp-bar-earning')
    expect(html).not.toContain('boost-shine')
    expect(html).not.toContain('boost-ember')
  })
})
