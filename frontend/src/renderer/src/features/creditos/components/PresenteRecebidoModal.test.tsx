import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

// O Modal de verdade usa portal (precisa do DOM): aqui ele mostra o título
// e diz se dá para fechar.
vi.mock('../../../shared/ui/Modal', () => ({
  default: ({
    title,
    onClose,
    children
  }: {
    title?: string
    onClose?: () => void
    children?: React.ReactNode
  }) => (
    <div data-closable={String(Boolean(onClose))} data-title={title}>
      {children}
    </div>
  )
}))

import type { CreditsEntry } from '../api/creditos'
import { PresenteRecebidoDialog } from './PresenteRecebidoModal'

const gift = (over: Partial<CreditsEntry>): CreditsEntry => ({
  id: 1,
  kind: 'transferencia_recebida',
  amount_cents: 1000,
  method: '',
  description: '',
  created_at: '2026-12-03T15:00:00Z',
  peer: { id: 'u2', username: 'bia', display_name: 'Bia', avatar_url: '/b.png' },
  message: '',
  ...over
})

const noop = (): void => {}
const render = (gifts: CreditsEntry[]): string =>
  renderToStaticMarkup(<PresenteRecebidoDialog gifts={gifts} onSeeCredits={noop} onClose={noop} />)

describe('PresenteRecebidoDialog', () => {
  it('um presente: quem enviou, quanto, a mensagem e as duas ações', () => {
    const html = render([gift({ message: 'feliz aniversário' })])
    expect(html).toContain('data-title="Você ganhou um presente!"')
    expect(html).toContain('Bia te enviou R$ 10,00 em créditos.')
    expect(html).toContain('feliz aniversário')
    expect(html).toContain('Ver meus créditos')
    expect(html).toContain('Fechar')
    expect(html).toContain('data-closable="true"')
  })

  it('vários presentes: uma lista numa janela só', () => {
    const html = render([
      gift({ id: 2, kind: 'presente', amount_cents: 2500 }),
      gift({ id: 1, peer: { id: 'u3', username: 'caio', display_name: '' } })
    ])
    expect(html).toContain('data-title="Você ganhou 2 presentes!"')
    expect(html).toContain('Bia te enviou R$ 25,00 em créditos.')
    expect(html).toContain('caio te enviou R$ 10,00 em créditos.')
    expect(html.match(/<li[ >]/g)).toHaveLength(2)
  })

  it('quem enviou saiu da Salinha', () => {
    expect(render([gift({ peer: null })])).toContain(
      'Alguém que saiu da Salinha te enviou R$ 10,00 em créditos.'
    )
  })

  it('sem presentes, nada', () => {
    expect(render([])).toBe('')
  })
})
