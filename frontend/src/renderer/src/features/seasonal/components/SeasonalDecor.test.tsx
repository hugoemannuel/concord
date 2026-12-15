import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

// O show (trenó e presentes) só desenha quando algo passa; aqui basta saber se foi montado.
vi.mock('./FestiveShow', () => ({ FestiveShow: () => <i data-festive-show="" /> }))

import { decorScene } from '../lib/decorScene'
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

describe('o que entra em cena', () => {
  const now = { natal: true, editing: false, snow: true, fun: true, visitor: false }

  it('com o tema de Natal e tudo ligado: pisca-pisca, neve e o trenó com os presentes', () => {
    expect(decorScene(now)).toEqual({ natal: true, snow: true, show: true })
  })

  it('cada opção desliga só a sua parte', () => {
    expect(decorScene({ ...now, snow: false })).toEqual({ natal: true, snow: false, show: true })
    expect(decorScene({ ...now, fun: false })).toEqual({ natal: true, snow: true, show: false })
  })

  it('o visitante de uma call não tem como desligar, então fica sem neve e sem presentes', () => {
    expect(decorScene({ ...now, visitor: true })).toEqual({ natal: true, snow: false, show: false })
  })

  it('fora do tema, ou com o editor de tema mostrando um rascunho, nada entra', () => {
    expect(decorScene({ ...now, natal: false }).natal).toBe(false)
    expect(decorScene({ ...now, editing: true }).natal).toBe(false)
  })
})
