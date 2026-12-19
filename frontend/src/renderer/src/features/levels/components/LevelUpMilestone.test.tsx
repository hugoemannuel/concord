import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ScreenCelebration } from '../hooks/useScreenCelebration'

let current: ScreenCelebration | null = null
vi.mock('../hooks/useScreenCelebration', () => ({ useScreenCelebration: () => current }))
vi.mock('../../call/store/callStore', () => ({
  useCallStore: { getState: () => ({ status: 'idle' }) }
}))

import LevelUpMilestone from './LevelUpMilestone'

const celebrate = (level: number, previous = level - 1): void => {
  current = { key: level, userId: 'eu', level, previous, own: true }
}

const screen = (reduce: boolean): void => {
  vi.stubGlobal('window', {
    innerWidth: 1280,
    innerHeight: 720,
    devicePixelRatio: 1,
    matchMedia: () => ({ matches: reduce })
  })
}

describe('LevelUpMilestone', () => {
  beforeEach(() => screen(false))
  afterEach(() => {
    current = null
    vi.unstubAllGlobals()
  })

  it('sem celebração ou numa subida comum não mostra nada', () => {
    expect(renderToStaticMarkup(<LevelUpMilestone />)).toBe('')
    celebrate(23)
    expect(renderToStaticMarkup(<LevelUpMilestone />)).toBe('')
  })

  it('13, 14, 22 e 24 são subidas comuns: nenhuma cena própria', () => {
    for (const level of [13, 14, 22, 24]) {
      celebrate(level)
      expect(renderToStaticMarkup(<LevelUpMilestone />), `nível ${level}`).toBe('')
    }
  })

  it('no 30 toca as vinhas de esmeralda, com o rótulo do marco', () => {
    celebrate(30)
    const html = renderToStaticMarkup(<LevelUpMilestone />)
    expect(html).toContain('data-milestone="vines"')
    expect(html).toContain('<canvas')
    expect(html).toContain('>30</p>')
    expect(html).toContain('Marco 30 · Vinhas de esmeralda')
  })

  it('no 30 com movimento reduzido: sem vinhas, só o título', () => {
    screen(true)
    celebrate(30)
    const html = renderToStaticMarkup(<LevelUpMilestone />)
    expect(html).toContain('data-milestone="vines"')
    expect(html).not.toContain('<canvas')
    expect(html).toContain('level-fade')
    expect(html).toContain('>30</p>')
  })

  it('o marco lendário mantém coroa e "LENDÁRIO"', () => {
    celebrate(100)
    const html = renderToStaticMarkup(<LevelUpMilestone />)
    expect(html).toContain('data-milestone="legendary"')
    expect(html).toContain('LENDÁRIO')
    expect(html).toContain('Nível 100')
  })

  it('no 100 a cena desenha a coroa e a palavra: o DOM só guarda o lugar das duas', () => {
    celebrate(100)
    const html = renderToStaticMarkup(<LevelUpMilestone />)
    expect(html).not.toContain('<svg')
    expect(html).toContain('visibility:hidden')
    // A faixa continua em DOM.
    expect(html).toContain('Nível 100')
  })

  it('no 200 com movimento reduzido: coroa e "LENDÁRIO" aparecem em DOM', () => {
    screen(true)
    celebrate(200)
    const html = renderToStaticMarkup(<LevelUpMilestone />)
    expect(html).toContain('<svg')
    expect(html).toContain('LENDÁRIO')
    expect(html).not.toContain('visibility:hidden')
    expect(html).toContain('Nível 200')
  })

  it('cena que desenha o próprio número deixa o título só guardando o lugar', () => {
    celebrate(50)
    expect(renderToStaticMarkup(<LevelUpMilestone />)).toContain('visibility:hidden')
  })

  it('com movimento reduzido: sem canvas, só o título aparecendo e sumindo', () => {
    screen(true)
    celebrate(20)
    const html = renderToStaticMarkup(<LevelUpMilestone />)
    expect(html).not.toContain('<canvas')
    expect(html).toContain('level-fade')
    expect(html).toContain('>20</p>')
  })
})
