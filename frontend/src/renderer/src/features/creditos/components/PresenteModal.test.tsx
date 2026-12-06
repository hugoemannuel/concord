import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

// O Modal de verdade usa portal (precisa do DOM): aqui ele só diz se dá
// para fechar (X, Esc e fundo dependem de onClose).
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

import type { CreditsView } from '../api/creditos'
import { PresenteDialog, type PresenteStepProps } from './PresenteModal'

const view: CreditsView = {
  enabled: true,
  providers: { stripe: true, crypto: false },
  can_top_up: true,
  blocked: '',
  balance_cents: 2500,
  min_cents: 500,
  max_cents: 100000,
  presets: [1000, 2500, 5000, 10000],
  entries: [],
  pending: []
}

const noop = (): void => {}
const props: PresenteStepProps = {
  view,
  step: 'form',
  friend: { id: 'u2', name: 'Bia' },
  amountCents: 1000,
  message: '',
  error: null,
  onPick: noop,
  onChoose: noop,
  onClose: noop
}

describe('PresenteDialog', () => {
  it('o título é "Enviar presente"', () => {
    expect(renderToStaticMarkup(<PresenteDialog {...props} />)).toContain(
      'data-title="Enviar presente"'
    )
  })

  it('dá para fechar (nada é enviado do saldo: não há o que esperar)', () => {
    expect(renderToStaticMarkup(<PresenteDialog {...props} />)).toContain('data-closable="true"')
  })

  it('sem "Usar meus créditos": só o formulário da compra para o amigo', () => {
    const html = renderToStaticMarkup(<PresenteDialog {...props} />)
    expect(html).not.toContain('Usar meus')
    expect(html).not.toContain('Como você quer enviar?')
  })
})
