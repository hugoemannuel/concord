import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { CreditsEntry, CreditsView } from '../api/creditos'
import { CreditosPanel } from './CreditosSection'
import ExtratoList from './ExtratoList'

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

const entry: CreditsEntry = {
  id: 1,
  kind: 'recarga',
  amount_cents: 2500,
  method: 'pix',
  description: '',
  created_at: '2026-12-03T15:00:00Z'
}

const noop = (): void => {}

const panel = (over: Partial<CreditsView> = {}, done = true): string =>
  renderToStaticMarkup(
    <CreditosPanel view={{ ...view, ...over }} entriesDone={done} onAdd={noop} onMore={noop} />
  )

describe('CreditosPanel', () => {
  it('mostra o saldo em pontos (sem R$) e o botão', () => {
    const html = panel()
    expect(html).toContain('Seu saldo')
    expect(html).toContain('25 pontos')
    expect(html).not.toContain('R$')
    expect(html).toContain('Comprar pontos')
    expect(html).not.toContain('disabled=""')
  })

  it('saldo com fração (cripto parcial) mostra as casas', () => {
    expect(panel({ balance_cents: 11258 })).toContain('112,58 pontos')
  })

  it('o saldo não quebra entre o número e "pontos" ao lado dos botões', () => {
    expect(panel()).toMatch(/<p class="[^"]*whitespace-nowrap[^"]*">25 pontos<\/p>/)
  })

  it('conta bloqueada mostra o motivo e o botão desabilitado', () => {
    const html = panel({ can_top_up: false, blocked: 'email' })
    expect(html).toContain('Confirme seu e-mail para comprar pontos.')
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>.*Comprar pontos/s)
  })

  it('saldo negativo mostra o aviso', () => {
    const html = panel({ balance_cents: -400 })
    expect(html).toContain('−4 pontos')
    expect(html).toContain(
      'Seu saldo ficou negativo por causa de um estorno. Ele volta ao normal na próxima compra.'
    )
  })

  it('compra desligada (só saldo antigo) não oferece o botão', () => {
    const html = panel({ enabled: false })
    expect(html).toContain('25 pontos')
    expect(html).not.toContain('Comprar pontos')
  })

  it('extrato vazio', () => {
    expect(panel()).toContain('Nada por aqui ainda.')
  })

  it('os pagamentos pendentes ficam entre o saldo e o extrato', () => {
    const html = renderToStaticMarkup(
      <CreditosPanel
        view={view}
        entriesDone
        onAdd={noop}
        onMore={noop}
        pending={<p>lista de pendentes</p>}
      />
    )
    const at = html.indexOf('lista de pendentes')
    expect(at).toBeGreaterThan(html.indexOf('Seu saldo'))
    expect(at).toBeLessThan(html.indexOf('Extrato'))
  })
})

describe('ExtratoList', () => {
  it('lista descrição, data e valor com sinal', () => {
    const html = renderToStaticMarkup(
      <ExtratoList
        entries={[entry, { ...entry, id: 2, kind: 'estorno', amount_cents: -400 }]}
        done
        onMore={noop}
      />
    )
    expect(html).toContain('Compra por Pix')
    expect(html).toContain('+25 pontos')
    expect(html).toContain('Estorno')
    expect(html).toContain('−4 pontos')
    expect(html).not.toContain('R$')
    expect(html).toContain('03/12/2026')
    expect(html).not.toContain('Carregar mais')
  })

  it('com mais páginas, oferece carregar mais', () => {
    const html = renderToStaticMarkup(<ExtratoList entries={[entry]} done={false} onMore={noop} />)
    expect(html).toContain('Carregar mais')
  })
})
