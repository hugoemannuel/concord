import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { CreditsEntry, CreditsView, TopUp } from '../api/creditos'
import AmigoList from './AmigoList'
import { CreditosPanel } from './CreditosSection'
import ExtratoList from './ExtratoList'
import { RecargaStepContent, type RecargaStepProps } from './RecargaModal'
import { PresenteStepContent, type PresenteStepProps } from './PresenteModal'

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
const bia = { id: 'u2', name: 'Bia' }
const friends = [
  { id: 'u2', username: 'bia', display_name: 'Bia' },
  { id: 'u3', username: 'caio', display_name: '' }
]

/** O botão com esse rótulo está desabilitado? */
const disabled = (html: string, label: string): boolean =>
  new RegExp(`<button[^>]*disabled=""[^>]*>(?:(?!</button>).)*${label}`, 's').test(html)

describe('CreditosPanel: um botão só para presente', () => {
  const panel = (over: Partial<CreditsView> = {}): string =>
    renderToStaticMarkup(
      <CreditosPanel
        view={{ ...view, ...over }}
        entriesDone
        onAdd={noop}
        onMore={noop}
        onGift={noop}
      />
    )

  it('mostra "Enviar presente" no lugar de "Transferir" e "Dar de presente"', () => {
    const html = panel()
    expect(html).toContain('Enviar presente')
    expect(html).not.toContain('Transferir')
    expect(html).not.toContain('Dar de presente')
    expect(disabled(html, 'Enviar presente')).toBe(false)
  })

  it('sem saldo, ainda dá para comprar o presente', () => {
    expect(disabled(panel({ balance_cents: 0 }), 'Enviar presente')).toBe(false)
  })

  it('compra desligada e nada para enviar: nem comprar pontos nem presente', () => {
    const html = panel({ enabled: false, can_top_up: false, balance_cents: 0 })
    expect(html).not.toContain('Comprar pontos')
    expect(html).not.toContain('Enviar presente')
  })

  it('compra desligada, com pontos para enviar do saldo: o presente aparece', () => {
    const html = panel({ enabled: false, can_top_up: false, balance_cents: 1000 })
    expect(html).not.toContain('Comprar pontos')
    expect(disabled(html, 'Enviar presente')).toBe(false)
  })

  it('conta que não pode comprar: o presente fica desabilitado', () => {
    const html = panel({ can_top_up: false, blocked: 'email' })
    expect(disabled(html, 'Enviar presente')).toBe(true)
  })
})

describe('ExtratoList com a outra pessoa', () => {
  it('presente: nome e mensagem', () => {
    const entry: CreditsEntry = {
      id: 1,
      kind: 'transferencia_recebida',
      amount_cents: 1000,
      method: '',
      description: '',
      created_at: '2026-12-03T15:00:00Z',
      peer: { id: 'u2', username: 'bia', display_name: 'Bia' },
      message: 'valeu pela pizza'
    }
    const html = renderToStaticMarkup(<ExtratoList entries={[entry]} done onMore={noop} />)
    expect(html).toContain('Presente de Bia')
    expect(html).toContain('valeu pela pizza')
    expect(html).toContain('+10 pontos')
  })
})

describe('AmigoList', () => {
  it('lista os amigos (o nome de exibição, senão o usuário) com o título', () => {
    const html = renderToStaticMarkup(
      <AmigoList friends={friends} query="" onQuery={noop} onPick={noop} />
    )
    expect(html).toContain('Escolha um amigo')
    expect(html).toContain('Bia')
    expect(html).toContain('caio')
  })

  it('filtra pela busca', () => {
    const html = renderToStaticMarkup(
      <AmigoList friends={friends} query="cai" onQuery={noop} onPick={noop} />
    )
    expect(html).not.toContain('Bia')
    expect(html).toContain('caio')
  })

  it('sem amigos', () => {
    const html = renderToStaticMarkup(
      <AmigoList friends={[]} query="" onQuery={noop} onPick={noop} />
    )
    expect(html).toContain('Nenhum amigo encontrado.')
  })
})

describe('PresenteStepContent', () => {
  const base: PresenteStepProps = {
    view,
    step: 'form',
    friend: null,
    amountCents: 1000,
    message: 'valeu',
    busy: false,
    error: null,
    onPick: noop,
    onChoose: noop,
    onOwn: noop,
    onBuy: noop,
    onBack: noop,
    onSend: noop,
    onClose: noop
  }
  const render = (over: Partial<PresenteStepProps>): string =>
    renderToStaticMarkup(<PresenteStepContent {...base} {...over} />)

  it('formulário: amigo, pontos (com o preço) e mensagem', () => {
    const html = render({ friend: bia })
    expect(html).toContain('Quantos pontos você quer dar?')
    expect(html).toContain('inputMode="numeric"')
    expect(html).toContain('value="10"')
    expect(html).toContain('10 pontos · R$ 10,00')
    expect(html).toContain('Mensagem (opcional)')
    expect(html).toContain('maxLength="80"')
    expect(html).toContain('Continuar')
    expect(html).toContain('Bia')
    expect(html).not.toContain('Usar meus')
  })

  it('sem amigo, o seletor', () => {
    expect(render({})).toContain('Escolha um amigo')
  })

  it('comprando: os passos da recarga de presente', () => {
    expect(render({ step: 'buy', friend: bia, buyContent: <p>passos da recarga</p> })).toContain(
      'passos da recarga'
    )
  })
})

describe('Presente comprado: os passos da recarga', () => {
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
  const props: RecargaStepProps = {
    view,
    step: 'paid',
    method: 'card',
    amountCents: 2500,
    coins: null,
    topUp: paid,
    busy: false,
    error: null,
    giftName: 'Bia',
    onMethod: noop,
    onAmount: noop,
    onCoin: noop,
    onReopen: noop,
    onClose: noop
  }

  it('pago: confirma para quem foi', () => {
    expect(renderToStaticMarkup(<RecargaStepContent {...props} />)).toContain(
      'Presente enviado para Bia.'
    )
  })

  it('escolha do pagamento só com os provedores ligados', () => {
    const html = renderToStaticMarkup(<RecargaStepContent {...props} step="method" topUp={null} />)
    expect(html).toContain('>Pix<')
    expect(html).toContain('>Cartão<')
    expect(html).not.toContain('Cripto')
    const both = renderToStaticMarkup(
      <RecargaStepContent
        {...props}
        step="method"
        topUp={null}
        view={{ ...view, providers: { stripe: true, crypto: true } }}
      />
    )
    expect(both).toContain('Cripto')
  })
})
