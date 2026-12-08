import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import LiveZoomControls from './LiveZoomControls'

const noop = (): void => {}
const render = (limit: 'min' | 'mid' | 'max'): string =>
  renderToStaticMarkup(
    <LiveZoomControls limit={limit} onZoomOut={noop} onZoomIn={noop} onReset={noop} />
  )

describe('LiveZoomControls', () => {
  it('diminuir, aumentar e restaurar, com rótulo para o leitor de tela', () => {
    const html = render('mid')
    expect(html.match(/<button/g)).toHaveLength(3)
    expect(html).toContain('aria-label="Diminuir zoom"')
    expect(html).toContain('aria-label="Aumentar zoom"')
    expect(html).toContain('aria-label="Restaurar zoom"')
    expect(html).not.toContain('aria-disabled="true"')
  })

  it('em 1x diminuir e restaurar ficam desativados, mas focáveis', () => {
    const html = render('min')
    expect(html.match(/aria-disabled="true"/g)).toHaveLength(2)
    expect(html).not.toContain('disabled=""')
    expect(html).toMatch(/aria-label="Aumentar zoom"(?![^>]*aria-disabled="true")/)
  })

  it('em 5x o aumentar fica desativado', () => {
    const html = render('max')
    expect(html.match(/aria-disabled="true"/g)).toHaveLength(1)
    expect(html).toMatch(/aria-label="Aumentar zoom"[^>]*aria-disabled="true"/)
  })

  it('em 1x aparece só com o mouse no tile; ampliada fica à vista', () => {
    expect(render('min')).toContain('group-hover/tile:opacity-100')
    expect(render('mid')).not.toContain('group-hover/tile:opacity-100')
  })

  it('fica acima da barra da tela cheia e com alvo de toque de 40 px', () => {
    const html = render('mid')
    expect(html).toContain('z-40')
    expect(html).toContain('size-10')
  })
})
