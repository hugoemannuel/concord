import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import KindPicker from './KindPicker'

describe('KindPicker', () => {
  it('marca a escolha com aria-pressed', () => {
    const html = renderToStaticMarkup(<KindPicker value="duelo" onChange={() => {}} />)
    expect(html).toContain('role="group"')
    expect(html).toMatch(/aria-pressed="false"[^>]*>.*Completar o time/)
    expect(html).toMatch(/aria-pressed="true"[^>]*>.*Lançar um desafio/)
  })
})
