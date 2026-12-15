import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { SantaHat, SantaHatArt } from './SantaHat'

describe('SantaHat', () => {
  it('o desenho é decorativo e leva a classe de quem chama', () => {
    const html = renderToStaticMarkup(<SantaHatArt className="w-5" />)
    expect(html).toContain('aria-hidden="true"')
    expect(html).toContain('natal-hat pointer-events-none w-5')
    expect(html).toContain('natal-hat-red')
  })

  it('fora do tema de Natal o gorro do trilho não aparece', () => {
    expect(renderToStaticMarkup(<SantaHat />)).toBe('')
  })
})
