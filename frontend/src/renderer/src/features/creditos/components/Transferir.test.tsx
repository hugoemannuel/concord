import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { CreditsEntry, CreditsView, TopUp } from '../api/creditos'
import AmigoList from './AmigoList'
import { CreditosPanel } from './CreditosSection'
import ExtratoList from './ExtratoList'
import RecargaDestino from './RecargaDestino'
import { RecargaStepContent, type RecargaStepProps } from './RecargaModal'
import { TransferirStepContent, type TransferirStepProps } from './TransferirModal'

const view: CreditsView = {
  enabled: true,
  providers: { stripe: true, crypto: false },
  can_top_up: true,
  blocked: '',
  balance_cents: 2500,
  min_cents: 500,
  max_cents: 100000,
  presets: [1000, 2500, 5000, 10000],
  transfer_min_cents: 100,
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

describe('CreditosPanel: transferir e presente', () => {
  const panel = (over: Partial<CreditsView> = {}): string =>
    renderToStaticMarkup(
      <CreditosPanel
        view={{ ...view, ...over }}
        entriesDone
        onAdd={noop}
        onMore={noop}
        onGift={noop}
        onTransfer={noop}
      />
    )

  it('mostra "Dar de presente" e "Transferir"', () => {
    const html = panel()
    expect(html).toContain('Dar de presente')
    expect(html).toContain('Transferir')
    expect(disabled(html, 'Transferir')).toBe(false)
  })

  it('sem saldo para o mínimo, "Transferir" fica desabilitado', () => {
    expect(disabled(panel({ balance_cents: 50 }), 'Transferir')).toBe(true)
    expect(disabled(panel({ balance_cents: -400 }), 'Transferir')).toBe(true)
  })

  it('recarga desligada: sem presente, mas o saldo ainda se transfere', () => {
    const html = panel({ enabled: false, can_top_up: false })
    expect(html).not.toContain('Dar de presente')
    expect(html).toContain('Transferir')
  })
})

describe('ExtratoList com a outra pessoa', () => {
  it('nome e mensagem', () => {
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
    expect(html).toContain('Transferência de Bia')
    expect(html).toContain('valeu pela pizza')
    expect(html).toContain('+R$ 10,00')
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

describe('TransferirStepContent', () => {
  const base: TransferirStepProps = {
    view,
    step: 'form',
    friend: null,
    amountCents: 1000,
    message: 'valeu',
    busy: false,
    error: null,
    onPick: noop,
    onReview: noop,
    onBack: noop,
    onSend: noop,
    onClose: noop
  }
  const render = (over: Partial<TransferirStepProps>): string =>
    renderToStaticMarkup(<TransferirStepContent {...base} {...over} />)

  it('formulário: amigo, valor, mensagem e saldo', () => {
    const html = render({ friend: bia })
    expect(html).toContain('Quanto você quer enviar?')
    expect(html).toContain('Mensagem (opcional)')
    expect(html).toContain('Seu saldo: R$ 25,00')
    expect(html).toContain('maxLength="80"')
    expect(html).toContain('Continuar')
    expect(html).toContain('Bia')
  })

  it('confirmação: o texto da spec, a mensagem e o "Enviar"', () => {
    const html = render({ step: 'confirm', friend: bia })
    expect(html).toContain('Enviar R$ 10,00 para Bia? Não dá para desfazer.')
    expect(html).toContain('valeu')
    expect(html).toContain('Enviar')
    expect(html).toContain('Voltar')
  })

  it('enviando: o voltar fica desabilitado', () => {
    expect(disabled(render({ step: 'confirm', friend: bia, busy: true }), 'Voltar')).toBe(true)
    expect(disabled(render({ step: 'confirm', friend: bia }), 'Voltar')).toBe(false)
  })

  it('confirmação com erro do servidor', () => {
    const html = render({ step: 'confirm', friend: bia, error: 'Saldo insuficiente.' })
    expect(html).toContain('role="alert"')
    expect(html).toContain('Saldo insuficiente.')
  })

  it('sucesso', () => {
    const html = render({ step: 'done', friend: bia })
    expect(html).toContain('R$ 10,00 enviados para Bia.')
    expect(html).toContain('Fechar')
  })
})

describe('Recarga: para mim ou para um amigo', () => {
  it('as duas escolhas, a marcada com aria-pressed', () => {
    const html = renderToStaticMarkup(
      <RecargaDestino gift={false} giftTo={null} onChoose={noop} onPick={noop} />
    )
    expect(html).toContain('Para mim')
    expect(html).toContain('Para um amigo')
    expect(html).toMatch(/aria-pressed="true"[^>]*>Para mim/)
    expect(html).not.toContain('Escolha um amigo')
  })

  it('para um amigo abre o seletor', () => {
    const html = renderToStaticMarkup(
      <RecargaDestino gift giftTo={null} onChoose={noop} onPick={noop} />
    )
    expect(html).toMatch(/aria-pressed="true"[^>]*>Para um amigo/)
    expect(html).toContain('Escolha um amigo')
  })

  it('presente pago: confirma para quem foi', () => {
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
      method: 'stripe',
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
    expect(renderToStaticMarkup(<RecargaStepContent {...props} />)).toContain(
      'Presente enviado para Bia.'
    )
  })
})
