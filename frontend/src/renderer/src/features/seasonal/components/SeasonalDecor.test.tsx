import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { SeasonalDecorView } from './SeasonalDecor'

const render = (props: Partial<Parameters<typeof SeasonalDecorView>[0]> = {}): string =>
  renderToStaticMarkup(<SeasonalDecorView natal snow paused={false} {...props} />)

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
})
