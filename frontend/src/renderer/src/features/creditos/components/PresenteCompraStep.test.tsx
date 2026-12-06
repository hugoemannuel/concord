import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { CreditsView, TopUp } from '../api/creditos'
import { useCreditosStore } from '../store/creditosStore'
import { PresenteCompraBody } from './PresenteCompraStep'

const view: CreditsView = {
  enabled: true,
  providers: { stripe: true, crypto: false },
  can_top_up: true,
  blocked: '',
  balance_cents: 0,
  min_cents: 500,
  max_cents: 100000,
  presets: [1000, 2500, 5000, 10000],
  entries: [],
  pending: []
}

const paid: TopUp = {
  id: 'r1',
  provider: 'stripe',
  amount_cents: 2500,
  status: 'paid',
  reason: '',
  method: 'pix',
  url: '',
  expires_at: '2026-12-03T12:30:00Z',
  created_at: '2026-12-03T12:00:00Z',
  gift_to: 'u2'
}

const noop = (): void => {}
const bia = { id: 'u2', name: 'Bia' }
type State = ReturnType<typeof useCreditosStore.getState>
const render = (over: Partial<State>): string =>
  renderToStaticMarkup(
    <PresenteCompraBody
      view={view}
      friend={bia}
      amountCents={2500}
      onBack={noop}
      onClose={noop}
      s={{ ...useCreditosStore.getState(), giftTo: bia, amountCents: 2500, ...over }}
    />
  )

describe('PresenteCompraStep', () => {
  it('escolhendo o pagamento: o resumo (para quem, pontos e preço) e o "Voltar"', () => {
    const html = render({ step: 'method' })
    expect(html).toContain('Presente para Bia: 25 pontos · R$ 25,00')
    expect(html).toContain('>Pix<')
    expect(html).toContain('Voltar')
  })

  it('pago: só a confirmação, sem resumo nem "Voltar"', () => {
    const html = render({ step: 'paid', topUp: paid })
    expect(html).toContain('Presente enviado para Bia.')
    expect(html).not.toContain('Presente para Bia:')
    expect(html).not.toContain('Voltar')
  })
})
