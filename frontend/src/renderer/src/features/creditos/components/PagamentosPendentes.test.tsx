import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { TopUp } from '../api/creditos'
import { PendentesList, type PendentesListProps } from './PagamentosPendentes'

const pix: TopUp = {
  id: 'p1',
  provider: 'stripe_pix',
  amount_cents: 2500,
  status: 'pending',
  reason: '',
  method: 'pix',
  url: 'https://payments.stripe.com/qr/instructions/x',
  expires_at: '2026-12-05T12:30:00Z',
  created_at: '2026-12-05T12:00:00Z'
}
const crypto: TopUp = { ...pix, id: 'c1', provider: 'nowpayments', method: 'crypto' }
const gift: TopUp = {
  ...pix,
  id: 'g1',
  provider: 'stripe',
  method: 'card',
  gift_to: 'u2',
  gift_to_name: 'Ana'
}

const noop = (): void => {}
const base: PendentesListProps = {
  pending: [pix],
  partial: [],
  now: Date.parse('2026-12-05T12:18:00Z'),
  confirming: null,
  busy: false,
  error: null,
  onContinue: noop,
  onAsk: noop,
  onConfirm: noop,
  onDismiss: noop
}
const list = (over: Partial<PendentesListProps> = {}): string =>
  renderToStaticMarkup(<PendentesList {...base} {...over} />)

describe('Pagamentos pendentes', () => {
  it('sem pendentes nem parciais, não aparece', () => {
    expect(list({ pending: [] })).toBe('')
  })

  it('cada pendente: método, valor, prazo, "Continuar" e "Cancelar"', () => {
    const html = list()
    expect(html).toContain('Pagamentos pendentes')
    expect(html).toContain('Pix · 25 pontos · R$ 25,00')
    expect(html).toContain('expira em 12 min')
    expect(html).toMatch(/<button[^>]*>.*Continuar.*<\/button>/s)
    expect(html).toMatch(/<button[^>]*>.*Cancelar.*<\/button>/s)
  })

  it('presente diz para quem é', () => {
    const html = list({ pending: [gift] })
    expect(html).toContain('Cartão · 25 pontos · R$ 25,00')
    expect(html).toContain('presente para Ana · expira em 12 min')
  })

  it('cripto traz o aviso curto da taxa de rede', () => {
    const html = list({ pending: [crypto] })
    expect(html).toContain('Cripto · 25 pontos · R$ 25,00')
    expect(html).toContain('Envie o valor mais a taxa de rede: o que conta é o que chega.')
    expect(list()).not.toContain('taxa de rede')
  })

  it('cancelar pede confirmação na própria linha', () => {
    const html = list({ confirming: 'p1' })
    expect(html).toContain('Cancelar este pagamento? Se você já pagou, o saldo ainda entra.')
    expect(html).toContain('Cancelar pagamento')
    expect(html).toContain('Voltar')
    expect(html).not.toContain('Continuar')
  })

  it('erro ao cancelar aparece como alerta na linha', () => {
    const html = list({
      confirming: 'p1',
      error: 'Não deu para cancelar agora. Tente de novo em instantes.'
    })
    expect(html).toMatch(/role="alert"[^>]*>Não deu para cancelar agora/)
  })

  it('cripto que chegou a menos mostra o aviso do parcial, sem ações', () => {
    const partial = { ...crypto, id: 'x1', status: 'failed' as const, reason: 'partial' as const }
    const html = list({ pending: [], partial: [partial] })
    expect(html).toContain('Pagamentos pendentes')
    expect(html).toContain('Cripto · 25 pontos · R$ 25,00')
    expect(html).toContain('Recebemos menos do que o combinado. Fale com a gente para resolver.')
    expect(html).not.toContain('Continuar')
  })

  it('cripto creditada pela metade diz quanto entrou, no lugar do aviso antigo', () => {
    const partial = {
      ...crypto,
      id: 'x1',
      status: 'paid' as const,
      reason: 'partial' as const,
      credited_cents: 1750
    }
    const html = list({ pending: [], partial: [partial] })
    expect(html).toContain('Chegou menos do que o combinado: entraram 17,5 de 25 pontos.')
    expect(html).not.toContain('Recebemos menos do que o combinado')
    expect(html).not.toContain('Continuar')
  })
})
