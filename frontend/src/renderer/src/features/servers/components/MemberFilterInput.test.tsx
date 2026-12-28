import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import MemberFilterInput from './MemberFilterInput'

describe('MemberFilterInput', () => {
  it('renderiza o campo com rótulo acessível e sem botão de limpar quando vazio', () => {
    const html = renderToStaticMarkup(<MemberFilterInput value="" onChange={vi.fn()} />)
    expect(html).toContain('Filtrar membros')
    expect(html).toContain('role="searchbox"')
    expect(html).not.toContain('Limpar filtro de membros')
  })

  it('mostra o botão de limpar quando há texto digitado', () => {
    const html = renderToStaticMarkup(<MemberFilterInput value="jaz" onChange={vi.fn()} />)
    expect(html).toContain('value="jaz"')
    expect(html).toContain('Limpar filtro de membros')
  })
})
