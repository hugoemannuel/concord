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

/** O botão com esse rótulo está desabilitado? */
const disabled = (html: string, label: string): boolean =>
  new RegExp(`<button[^>]*disabled=""[^>]*>(?:(?!</button>).)*${label}`, 's').test(html)

describe('PresenteDialog', () => {
  it('o título é "Enviar presente"', () => {
    expect(renderToStaticMarkup(<PresenteDialog {...props} />)).toContain(
      'data-title="Enviar presente"'
    )
  })

  it('dá para fechar, menos enquanto envia do saldo', () => {
    expect(renderToStaticMarkup(<PresenteDialog {...props} />)).toContain('data-closable="true"')
    expect(renderToStaticMarkup(<PresenteDialog {...props} step="confirm" busy />)).toContain(
      'data-closable="false"'
    )
  })

  it('como enviar: "Usar meus pontos", com o quanto dá (o saldo todo), e a compra', () => {
    const html = renderToStaticMarkup(<PresenteDialog {...props} step="pay" />)
    expect(html).toContain('Como você quer enviar?')
    expect(html).toContain('Usar meus pontos')
    expect(html).toContain('Você pode enviar até 25 pontos.')
    expect(html).not.toContain('palpites')
    expect(html).toContain('Comprar pontos para Bia')
    expect(disabled(html, 'Usar meus pontos')).toBe(false)
    expect(disabled(html, 'Comprar pontos para Bia')).toBe(false)
  })

  it('o saldo todo vale: "Usar meus pontos" habilitado', () => {
    const html = renderToStaticMarkup(<PresenteDialog {...props} step="pay" amountCents={2500} />)
    expect(disabled(html, 'Usar meus pontos')).toBe(false)
  })

  it('acima do saldo: "Usar meus pontos" desabilitado', () => {
    const html = renderToStaticMarkup(<PresenteDialog {...props} step="pay" amountCents={3000} />)
    expect(disabled(html, 'Usar meus pontos')).toBe(true)
    expect(disabled(html, 'Comprar pontos para Bia')).toBe(false)
    expect(html).toContain('Saldo insuficiente.')
  })

  it('conta que não pode enviar: desabilitado, com o motivo', () => {
    const html = renderToStaticMarkup(
      <PresenteDialog
        {...props}
        step="pay"
        view={{ ...view, blocked: 'email', can_top_up: false }}
      />
    )
    expect(disabled(html, 'Usar meus pontos')).toBe(true)
    expect(html).toContain('Sua conta não pode enviar pontos.')
  })

  it('confirmação em pontos, com a mensagem e o erro; depois, o sucesso', () => {
    const html = renderToStaticMarkup(
      <PresenteDialog {...props} step="confirm" message="valeu" error="Saldo insuficiente." />
    )
    expect(html).toContain('Enviar 10 pontos para Bia? Não dá para desfazer.')
    expect(html).toContain('valeu')
    expect(html).toContain('Saldo insuficiente.')
    expect(html).toContain('>Enviar<')
    expect(renderToStaticMarkup(<PresenteDialog {...props} step="done" />)).toContain(
      'Presente enviado para Bia.'
    )
  })

  it('o formulário não mostra as formas de enviar', () => {
    const html = renderToStaticMarkup(<PresenteDialog {...props} />)
    expect(html).not.toContain('Usar meus')
    expect(html).not.toContain('Como você quer enviar?')
  })
})
