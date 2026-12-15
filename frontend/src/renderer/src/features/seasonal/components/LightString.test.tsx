import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { LightString } from './LightString'

const html = renderToStaticMarkup(<LightString paused={false} />)

describe('pisca-pisca no topo da janela', () => {
  it('são cinco camadas (o fio e uma por cor) que se repetem na largura toda, qualquer que seja a janela', () => {
    expect(html.match(/<svg\b/g)).toHaveLength(5)
    expect(html.match(/<pattern\b/g)).toHaveLength(5)
    expect(html.match(/patternUnits="userSpaceOnUse"/g)).toHaveLength(5)
    // Cada camada (o <svg>) e o retângulo que ela preenche vão de ponta a ponta.
    expect(html.match(/width="100%"/g)).toHaveLength(10)
  })

  it('cada cor pisca como uma camada só (quatro animações, não uma por lâmpada)', () => {
    expect(html.match(/<ellipse\b/g)).toHaveLength(4)
    for (const color of [0, 1, 2, 3]) expect(html).toContain(`natal-bulbs natal-bulbs-${color}`)
  })

  it('cada camada preenche com o próprio desenho', () => {
    const ids = [...html.matchAll(/<pattern id="([^"]+)"/g)].map((m) => m[1])
    expect(new Set(ids).size).toBe(5)
    for (const id of ids) expect(html).toContain(`fill="url(#${id})"`)
  })

  it('é só decoração: fora do leitor de tela e sem receber clique', () => {
    expect(html).toMatch(/^<div aria-hidden="true"[^>]*pointer-events-none/)
    expect(html).not.toMatch(/<(button|a|input)\b/)
  })

  it('para com a janela em segundo plano', () => {
    expect(renderToStaticMarkup(<LightString paused />)).toContain('data-paused="true"')
    expect(html).not.toContain('data-paused')
  })
})
