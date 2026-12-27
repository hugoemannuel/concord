import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import CardNote from './CardNote'

const quick = {
  scope: { kind: 'global' as const },
  onSave: vi.fn(async () => true)
}

describe('CardNote', () => {
  it('não renderiza nada quando não há nota nem ação', () => {
    expect(renderToStaticMarkup(<CardNote />)).toBe('')
  })

  it('mostra convite de adicionar nota quando vazio com quickNote', () => {
    const html = renderToStaticMarkup(<CardNote quickNote={quick} />)
    expect(html).toContain('Adicionar uma nota')
    expect(html).toContain('<button')
  })

  it('torna a nota preenchida clicável com aria-label "Editar nota" quando quickNote está ativo', () => {
    const html = renderToStaticMarkup(<CardNote note="jogando agora" quickNote={quick} />)
    expect(html).toContain('aria-label="Editar nota"')
    expect(html).toContain('jogando agora')
  })

  it('na prévia do editor (onEdit) mantém EditableSpot em vez de quickNote', () => {
    const html = renderToStaticMarkup(
      <CardNote note="jogando" onEdit={() => {}} quickNote={quick} />
    )
    expect(html).toContain('aria-label="Editar nota"')
    expect(html).not.toContain('group/note')
  })

  it('no cartão de outra pessoa renderiza apenas o texto estático', () => {
    const html = renderToStaticMarkup(<CardNote note="só leitura" />)
    expect(html).toContain('só leitura')
    expect(html).not.toContain('<button')
  })
})
