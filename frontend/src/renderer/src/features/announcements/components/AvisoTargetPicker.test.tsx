import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { AvisoTarget } from '../lib/avisos'

vi.mock('../hooks/useTargetSearch', () => ({
  useTargetSearch: (kind: 'usuario' | 'servidor') => ({
    items:
      kind === 'usuario'
        ? [{ id: 'u1', label: '@ana', primary: 'Ana', secondary: '@ana', avatarUrl: '', kind: 'usuario' }]
        : [{ id: 's1', label: 'Clube', primary: 'Clube', secondary: '10 membros', avatarUrl: '', kind: 'servidor' }],
    loading: false,
    failed: false
  })
}))

import AvisoTargetPicker from './AvisoTargetPicker'

const render = (target: AvisoTarget): string =>
  renderToStaticMarkup(<AvisoTargetPicker target={target} onChange={() => {}} />)

describe('AvisoTargetPicker', () => {
  it('renderiza as três opções de destinatário sem busca em Todos', () => {
    const html = render({ type: 'todos' })
    expect(html).toContain('Todos')
    expect(html).toContain('Um usuário')
    expect(html).toContain('Um servidor')
    expect(html).not.toContain('Buscar usuário')
  })

  it('mostra busca quando usuário ou servidor está sem id', () => {
    const userHtml = render({ type: 'usuario', id: '', label: '' })
    expect(userHtml).toContain('Buscar usuário')
    expect(userHtml).toContain('@ana')

    const serverHtml = render({ type: 'servidor', id: '', label: '' })
    expect(serverHtml).toContain('Buscar servidor')
    expect(serverHtml).toContain('Clube')
  })

  it('mostra o destinatário escolhido com botão Trocar', () => {
    const userHtml = render({ type: 'usuario', id: 'u1', label: '@ana' })
    expect(userHtml).toContain('@ana')
    expect(userHtml).toContain('Trocar')
    expect(userHtml).not.toContain('Buscar usuário')

    const serverHtml = render({ type: 'servidor', id: 's1', label: 'Clube' })
    expect(serverHtml).toContain('Servidor: Clube')
    expect(serverHtml).toContain('Trocar')
  })
})
