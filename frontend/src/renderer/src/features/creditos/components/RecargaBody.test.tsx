import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { CreditsView } from '../api/creditos'
import { useCreditosStore } from '../store/creditosStore'
import { EXPIRED_MESSAGE } from '../lib/creditos'
import { RecargaBody } from './RecargaModal'

const view: CreditsView = {
  enabled: true,
  providers: { stripe: true, crypto: true },
  can_top_up: true,
  blocked: '',
  balance_cents: 0,
  min_cents: 500,
  max_cents: 100000,
  presets: [1000, 2500, 5000, 10000],
  transfer_min_cents: 100,
  entries: [],
  pending: []
}

type State = ReturnType<typeof useCreditosStore.getState>
const body = (over: Partial<State>): string =>
  renderToStaticMarkup(<RecargaBody view={view} s={{ ...useCreditosStore.getState(), ...over }} />)

describe('RecargaBody', () => {
  it('a recarga é só para mim: sem "Para mim / Para um amigo"', () => {
    for (const step of ['method', 'amount'] as const) {
      const html = body({ step })
      expect(html).not.toContain('Para um amigo')
      expect(html).not.toContain('Para mim')
      expect(html).not.toContain('Escolha um amigo')
    }
    expect(body({ step: 'amount' })).toContain('Voltar')
  })

  it('recarga que expirou volta ao método mostrando o aviso', () => {
    const html = body({ step: 'method', error: EXPIRED_MESSAGE })
    expect(html).toContain('>Cartão<')
    expect(html).toContain(EXPIRED_MESSAGE)
  })

  it('só com o Stripe ainda há o "Voltar" do valor (Pix ou Cartão)', () => {
    const html = renderToStaticMarkup(
      <RecargaBody
        view={{ ...view, providers: { stripe: true, crypto: false } }}
        s={{ ...useCreditosStore.getState(), step: 'amount' }}
      />
    )
    expect(html).toContain('Voltar')
  })

  it('na espera, "Voltar" (a recarga segue pendente) e nada de trocar o destinatário', () => {
    const html = body({
      step: 'waiting',
      topUp: {
        id: 'r1',
        provider: 'stripe',
        amount_cents: 2500,
        status: 'pending',
        reason: '',
        method: '',
        url: 'https://checkout.stripe.com/c/pay/cs_1',
        expires_at: '2026-12-03T12:30:00Z',
        created_at: '2026-12-03T12:00:00Z'
      }
    })
    expect(html).not.toContain('Para um amigo')
    expect(html).toContain('Voltar')
  })
})
