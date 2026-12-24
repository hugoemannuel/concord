import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { RetroStory } from '../../api/retrospectiva'
import { MUITO, ONTEM, POUCO } from '../../lib/fakeStories'
import { screensFor, type ScreenId } from '../../lib/screens'

// SSR lê o estado atual (sem window, matchMedia vale o padrão).
vi.spyOn(React, 'useSyncExternalStore').mockImplementation((_s, get) => get())
vi.mock('../../lib/shareImage', () => ({
  canShareImage: () => false,
  copyCard: vi.fn(),
  paintShareCard: vi.fn(),
  saveCard: vi.fn(),
  shareCard: vi.fn()
}))

const { TELAS } = await import('./index')

const text = (id: ScreenId, story: RetroStory): string => {
  const Tela = TELAS[id]
  const html = renderToStaticMarkup(<Tela story={story} year={2026} onRestart={vi.fn()} />)
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
}

describe('as telas', () => {
  it.each([
    ['muito', MUITO],
    ['pouco', POUCO],
    ['ontem', ONTEM],
    ['coruja', { ...MUITO, title: { ...MUITO.title, key: 'coruja' } }]
  ])('todas as de quem usou %s têm texto e nenhum buraco', (_name, story) => {
    for (const id of screensFor(story)) {
      expect(text(id, story).trim(), id).not.toBe('')
      expect(text(id, story), id).not.toMatch(/undefined|null|NaN/)
    }
  })

  it('dias: diz quando a janela esteve acesa', () => {
    expect(text('dias', POUCO)).toContain('Em 5 deles, a sua janela estava acesa.')
    expect(text('dias', ONTEM)).toContain('As janelas ainda estão apagadas')
    const always = { ...POUCO, days: { ...POUCO.days, total: 5 } }
    expect(text('dias', always)).toContain('ficou acesa em todos eles')
    expect(text('dias', { ...ONTEM, days: { ...ONTEM.days, total: 1 } })).toContain('Primeiro dia')
  })

  it('mensagens: sem canal que dê para citar, a frase dele não aparece', () => {
    expect(text('mensagens', MUITO)).toContain('#papo-furado')
    expect(text('mensagens', POUCO)).not.toContain('O canal que mais ouviu')
  })

  it('gente: com companhia, sem companhia e só com amizade nova', () => {
    expect(text('gente', MUITO)).toContain('Caio')
    expect(text('gente', POUCO)).toContain('Você dividiu call com 3 pessoas e fez 1 amizade nova.')
    expect(text('gente', { ...ONTEM, friends: 2 })).toContain('Você fez 2 amizades novas.')
  })

  it('a posição só aparece para quem tem', () => {
    expect(text('call', MUITO)).toContain('3%')
    expect(text('call', POUCO)).not.toContain('Entre os')
  })
})
