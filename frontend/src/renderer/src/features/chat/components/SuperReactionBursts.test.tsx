import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import SuperReactionBursts from './SuperReactionBursts'
import SuperReactionToggle from './SuperReactionToggle'

describe('SuperReactionBursts', () => {
  it('sem nada em cena não põe nada na tela', () => {
    expect(renderToStaticMarkup(<SuperReactionBursts />)).toBe('')
  })

  it('não recebe clique e some com "reduzir movimento"', () => {
    const css = readFileSync(new URL('./superReaction.css', import.meta.url), 'utf8')
    expect(css).toMatch(/\.super-burst\s*{[^}]*pointer-events:\s*none/)
    expect(css).toMatch(/prefers-reduced-motion: reduce\)\s*{\s*\.super-burst\s*{\s*display:\s*none/)
  })
})

describe('SuperReactionToggle', () => {
  it('diz se está ligado', () => {
    const html = (on: boolean): string =>
      renderToStaticMarkup(<SuperReactionToggle on={on} onChange={vi.fn()} />)
    expect(html(true)).toContain('aria-pressed="true"')
    expect(html(false)).toContain('aria-pressed="false"')
    expect(html(true)).toContain('aria-label="Super reação"')
  })
})
