import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

// O show (trenó e presentes) só desenha quando algo passa; aqui basta saber se foi montado.
vi.mock('./FestiveShow', () => ({ FestiveShow: () => <i data-festive-show="" /> }))

import { SeasonalDecorView } from './SeasonalDecor'

const render = (props: Partial<Parameters<typeof SeasonalDecorView>[0]> = {}): string =>
  renderToStaticMarkup(<SeasonalDecorView natal snow show paused={false} {...props} />)

describe('enfeites do tema de Natal', () => {
  it('fora do tema de Natal não desenha nada', () => {
    expect(render({ natal: false })).toBe('')
  })

  it('no tema de Natal desenha o pisca-pisca e a neve, sem atrapalhar clique nem leitor de tela', () => {
    const html = render()
    expect(html).toContain('natal-lights')
    expect(html).toContain('natal-snow')
    expect(html.match(/aria-hidden="true"/g)?.length).toBeGreaterThanOrEqual(2)
    expect(html.match(/pointer-events-none/g)?.length).toBeGreaterThanOrEqual(2)
    expect(html).not.toMatch(/<(button|a|input)\b/)
  })

  it('com a neve desligada fica só o pisca-pisca', () => {
    const html = render({ snow: false })
    expect(html).toContain('natal-lights')
    expect(html).not.toContain('natal-snow')
  })

  it('com a janela em segundo plano as animações ficam marcadas para parar', () => {
    expect(render({ paused: true }).match(/data-paused="true"/g)).toHaveLength(2)
    expect(render()).not.toContain('data-paused')
  })

  it('o trenó e os presentes entram com a opção ligada e saem com ela desligada', () => {
    expect(render()).toContain('data-festive-show')
    expect(render({ show: false })).not.toContain('data-festive-show')
    expect(render({ show: false })).toContain('natal-lights')
    expect(render({ natal: false, show: true })).toBe('')
  })
})
