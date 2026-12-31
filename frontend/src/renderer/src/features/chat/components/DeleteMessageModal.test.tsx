import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../../../shared/ui/Modal', () => ({
  default: ({ title, children }: { title: string; children: React.ReactNode }) => <div data-modal={title}>{children}</div>
}))

import DeleteMessageModal from './DeleteMessageModal'

describe('DeleteMessageModal', () => {
  it('pergunta antes de excluir, com cancelar', () => {
    const html = renderToStaticMarkup(<DeleteMessageModal onConfirm={vi.fn()} onClose={vi.fn()} />)
    expect(html).toContain('data-modal="Excluir mensagem"')
    expect(html).toContain('Tem certeza que quer excluir esta mensagem? Isso não pode ser desfeito.')
    expect(html).toMatch(/Cancelar[\s\S]*Excluir</)
  })
})
