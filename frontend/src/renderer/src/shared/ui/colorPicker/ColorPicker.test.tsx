import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ColorPicker from './ColorPicker'

const noop = (): void => {}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('ColorPicker', () => {
  it('área 2D, matiz e HEX com nomes e valores para o leitor de tela', () => {
    const html = renderToStaticMarkup(<ColorPicker value="#ff0000" label="Cor do banner" onChange={noop} />)
    expect(html).toContain('aria-label="Cor do banner: saturação e brilho"')
    expect(html).toContain('aria-roledescription="controle 2D"')
    expect(html).toContain('aria-valuetext="Saturação 100%, brilho 100%"')
    expect(html).toContain('aria-label="Cor do banner: matiz"')
    expect(html).toContain('aria-valuetext="0 graus"')
    expect(html).toContain('aria-label="Cor do banner: código HEX"')
    expect(html).toContain('value="#ff0000"')
  })

  it('a área fica no matiz da cor e o marcador no ponto dela', () => {
    const html = renderToStaticMarkup(<ColorPicker value="#0000ff" label="Cor" onChange={noop} />)
    expect(html).toContain('background-color:hsl(240 100% 50%)')
    expect(html).toContain('aria-valuenow="240"')
  })

  it('valor inválido vira preto, sem quebrar', () => {
    const html = renderToStaticMarkup(<ColorPicker value="url(x)" label="Cor" onChange={noop} />)
    expect(html).toContain('value="#000000"')
  })

  it('sem a API EyeDropper não há conta-gotas', () => {
    const html = renderToStaticMarkup(<ColorPicker value="#ff0000" label="Cor" onChange={noop} />)
    expect(html).not.toContain('Pegar uma cor da tela')
  })

  it('com a API (Electron, Chrome) o conta-gotas aparece', () => {
    vi.stubGlobal('window', { EyeDropper: function EyeDropper() {} })
    const html = renderToStaticMarkup(<ColorPicker value="#ff0000" label="Cor" onChange={noop} />)
    expect(html).toContain('aria-label="Pegar uma cor da tela"')
  })
})
