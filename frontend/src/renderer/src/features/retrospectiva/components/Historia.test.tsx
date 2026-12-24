import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { RetroStory } from '../api/retrospectiva'
import { MUITO } from '../lib/fakeStories'

// SSR lê o estado atual e não tem portal.
vi.spyOn(React, 'useSyncExternalStore').mockImplementation((_s, get) => get())
vi.mock('react-dom', async (original) => ({
  ...(await original<typeof import('react-dom')>()),
  createPortal: (node: React.ReactNode) => node
}))
vi.stubGlobal('document', { body: {} })
const motion = vi.hoisted(() => ({ reduced: false }))
vi.mock('../hooks/useReducedMotion', () => ({ useReducedMotion: () => motion.reduced }))

const { default: Historia } = await import('./Historia')

const render = (start: number, story: RetroStory = MUITO): string =>
  renderToStaticMarkup(<Historia story={story} year={2026} start={start} onClose={vi.fn()} />)

const count = (html: string, piece: string): number => html.split(piece).length - 1

describe('Historia', () => {
  it('mostra só a tela da vez, com as anteriores cheias na barra', () => {
    const html = render(2)
    expect(html).toContain('aria-label="3 de 10"')
    expect(count(html, 'class="rt-tela"')).toBe(1)
    expect(count(html, 'data-cheia')).toBe(2)
    expect(count(html, 'data-andando')).toBe(1)
    expect(html).toContain('aria-label="Pausar"')
  })

  it('a última não anda sozinha e não tem o que pausar', () => {
    const html = render(9)
    expect(html).toContain('data-tela="cartao"')
    expect(html).not.toContain('data-andando')
    expect(html).not.toContain('Pausar')
  })

  it('com movimento reduzido, a pessoa é quem passa as telas', () => {
    motion.reduced = true
    expect(render(0)).not.toContain('data-andando')
    motion.reduced = false
  })

  it('no título, o topo usa a cor do texto da parede dele', () => {
    expect(render(8, { ...MUITO, title: { ...MUITO.title, key: 'coruja' } })).toContain('--tinta:#e6dbff')
  })
})
