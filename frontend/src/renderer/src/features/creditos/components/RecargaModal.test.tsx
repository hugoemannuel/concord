import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Coin, CreditsView, TopUp } from '../api/creditos'
import RecargaAguardandoStep from './RecargaAguardandoStep'
import { CopyButtons } from './RecargaCriptoStep'
import RecargaMetodoStep from './RecargaMetodoStep'
import { RecargaStepContent, type RecargaStepProps } from './RecargaModal'
import RecargaMoedaStep from './RecargaMoedaStep'
import RecargaValorStep from './RecargaValorStep'

const view: CreditsView = {
  enabled: true,
  providers: { stripe: true, crypto: true },
  can_top_up: true,
  blocked: '',
  balance_cents: 0,
  min_cents: 500,
  max_cents: 100000,
  presets: [1000, 2500, 5000, 10000],
  entries: [],
  pending: []
}

const stripeTopUp: TopUp = {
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

const cryptoTopUp: TopUp = {
  ...stripeTopUp,
  provider: 'nowpayments',
  url: 'https://nowpayments.io/payment/?iid=1&paymentId=2',
  pay: {
    amount: '4.12345678',
    currency: 'usdtbsc',
    address: '0xABCDEF0123456789',
    network: 'bsc',
    memo: ''
  }
}

const coins: Coin[] = [
  { code: 'btc', label: 'Bitcoin', network: 'Bitcoin', min_cents: 5000 },
  { code: 'usdtbsc', label: 'USDT', network: 'BSC', min_cents: 300 }
]

const noop = (): void => {}

describe('RecargaMetodoStep', () => {
  it('oferece Pix ou cartão e Cripto', () => {
    const html = renderToStaticMarkup(<RecargaMetodoStep onChoose={noop} />)
    expect(html).toContain('Pix ou cartão')
    expect(html).toContain('Cripto')
  })
})

describe('RecargaValorStep', () => {
  const valor = (over: Partial<Parameters<typeof RecargaValorStep>[0]> = {}): string =>
    renderToStaticMarkup(
      <RecargaValorStep
        view={view}
        method="stripe"
        busy={false}
        error={null}
        onSubmit={noop}
        {...over}
      />
    )

  it('mostra o texto, os quatro valores, "Outro" e o botão', () => {
    const html = valor()
    expect(html).toContain(
      'Escolha quanto quer colocar. Você paga por Pix ou cartão numa página segura do Stripe.'
    )
    for (const v of ['R$ 10', 'R$ 25', 'R$ 50', 'R$ 100', 'Outro']) expect(html).toContain(`>${v}<`)
    expect(html).toContain('Continuar para o pagamento')
  })

  it('Enter continua: é um formulário com o botão de envio', () => {
    expect(valor()).toMatch(
      /<form[^>]*>.*<button[^>]*type="submit"[^>]*>.*Continuar para o pagamento/s
    )
  })

  it('"Outro" ilegível mostra o erro da spec', () => {
    const html = valor({ initialOther: 'abc' })
    expect(html).toContain('Escolha um valor entre R$ 5 e R$ 1.000.')
  })

  it('erro do servidor aparece como alerta', () => {
    expect(valor({ error: 'O prazo desse pagamento acabou. É só gerar outro.' })).toMatch(
      /role="alert"[^>]*>O prazo desse pagamento acabou/
    )
  })

  it('conta bloqueada desabilita o envio e diz o motivo', () => {
    const html = valor({ view: { ...view, can_top_up: false, blocked: 'guest' } })
    expect(html).toContain('Contas de convidado não podem adicionar créditos.')
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*disabled=""/)
  })
})

describe('RecargaMoedaStep', () => {
  it('moeda abaixo do mínimo aparece desabilitada com o mínimo', () => {
    const html = renderToStaticMarkup(
      <RecargaMoedaStep
        coins={coins}
        amountCents={2500}
        busy={false}
        error={null}
        onChoose={noop}
      />
    )
    expect(html).toContain('Bitcoin')
    expect(html).toContain('USDT (rede BSC)')
    expect(html).toContain('mínimo R$ 50,00')
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>.*Bitcoin/s)
    expect(html).not.toMatch(/<button[^>]*disabled=""[^>]*>(?:(?!<\/button>).)*USDT/s)
  })
})

describe('RecargaAguardandoStep', () => {
  it('Stripe: o texto e os botões "Abrir de novo" e "Cancelar"', () => {
    const html = renderToStaticMarkup(
      <RecargaAguardandoStep topUp={stripeTopUp} coins={null} onReopen={noop} onCancel={noop} />
    )
    expect(html).toContain(
      'Abrimos a página de pagamento no seu navegador. Assim que o pagamento cair, seu saldo aparece aqui.'
    )
    expect(html).toContain('Abrir de novo')
    expect(html).toContain('Cancelar')
  })

  it('cripto: valor, endereço e rede, com os botões de copiar e o da página com QR', () => {
    const html = renderToStaticMarkup(
      <RecargaAguardandoStep topUp={cryptoTopUp} coins={coins} onReopen={noop} onCancel={noop} />
    )
    expect(html).toMatch(
      /Envie exatamente <strong[^>]*>4\.12345678 USDT<\/strong> para o endereço abaixo/
    )
    expect(html).toMatch(
      /pela rede <strong[^>]*>BSC<\/strong>\. Rede ou valor diferente pode fazer o pagamento se perder\./
    )
    expect(html).toContain('0xABCDEF0123456789')
    expect(html).toContain('Copiar valor')
    expect(html).toContain('Copiar endereço')
    expect(html).toContain('Abrir página com QR')
    expect(html).toContain('O saldo entra quando a rede confirmar. Pode levar alguns minutos.')
  })

  it('copiar: o botão copiado vira "Copiado" (anunciado) e o outro fica como estava', () => {
    const pay = cryptoTopUp.pay!
    const idle = renderToStaticMarkup(<CopyButtons pay={pay} copied={null} onCopy={noop} />)
    expect(idle).toContain('Copiar valor')
    expect(idle).toContain('Copiar endereço')
    expect(idle).not.toContain('Copiado')
    expect(idle).toMatch(/<p[^>]*aria-live="polite"[^>]*><\/p>/)

    const valor = renderToStaticMarkup(<CopyButtons pay={pay} copied="valor" onCopy={noop} />)
    expect(valor).not.toContain('Copiar valor')
    expect(valor).toContain('Copiar endereço')
    expect(valor).toMatch(/<p[^>]*aria-live="polite"[^>]*>Copiado<\/p>/)

    const endereco = renderToStaticMarkup(<CopyButtons pay={pay} copied="endereco" onCopy={noop} />)
    expect(endereco).toContain('Copiar valor')
    expect(endereco).not.toContain('Copiar endereço')
  })

  it('cripto sem página hospedada não mostra o botão do QR', () => {
    const html = renderToStaticMarkup(
      <RecargaAguardandoStep
        topUp={{ ...cryptoTopUp, url: '' }}
        coins={coins}
        onReopen={noop}
        onCancel={noop}
      />
    )
    expect(html).not.toContain('Abrir página com QR')
  })
})

describe('RecargaStepContent', () => {
  const base: RecargaStepProps = {
    view,
    step: 'method',
    method: 'stripe',
    amountCents: 2500,
    coins,
    topUp: { ...stripeTopUp, status: 'paid' },
    busy: false,
    error: null,
    onMethod: noop,
    onAmount: noop,
    onCoin: noop,
    onReopen: noop,
    onClose: noop
  }

  it('mostra o passo certo', () => {
    expect(renderToStaticMarkup(<RecargaStepContent {...base} />)).toContain('Pix ou cartão')
    expect(renderToStaticMarkup(<RecargaStepContent {...base} step="amount" />)).toContain('Outro')
    expect(renderToStaticMarkup(<RecargaStepContent {...base} step="coin" />)).toContain(
      'USDT (rede BSC)'
    )
    expect(renderToStaticMarkup(<RecargaStepContent {...base} step="waiting" />)).toContain(
      'Abrir de novo'
    )
  })

  it('o passo recebido anuncia em aria-live', () => {
    const html = renderToStaticMarkup(<RecargaStepContent {...base} step="paid" />)
    expect(html).toMatch(
      /aria-live="polite"[^>]*>Pagamento recebido\. R\$ 25,00 entraram no seu saldo\./
    )
  })
})
