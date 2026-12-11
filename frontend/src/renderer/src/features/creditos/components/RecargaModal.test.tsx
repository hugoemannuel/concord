import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Coin, CreditsView, TopUp } from '../api/creditos'
import RecargaAguardandoStep from './RecargaAguardandoStep'
import { CopyButtons } from './RecargaCriptoStep'
import { PixWaiting } from './RecargaPixStep'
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
  it('oferece Pix, Cartão e Cripto', () => {
    const html = renderToStaticMarkup(<RecargaMetodoStep onChoose={noop} />)
    expect(html).toMatch(/>Pix<\/button>/)
    expect(html).toMatch(/>Cartão<\/button>/)
    expect(html).toMatch(/>Cripto<\/button>/)
    expect(html).not.toContain('Pix ou cartão')
  })

  it('só os meios dos provedores ligados', () => {
    const stripe = renderToStaticMarkup(
      <RecargaMetodoStep onChoose={noop} providers={{ stripe: true, crypto: false }} />
    )
    expect(stripe).toContain('>Pix<')
    expect(stripe).toContain('>Cartão<')
    expect(stripe).not.toContain('Cripto')
    const crypto = renderToStaticMarkup(
      <RecargaMetodoStep onChoose={noop} providers={{ stripe: false, crypto: true }} />
    )
    expect(crypto).not.toContain('>Pix<')
    expect(crypto).toContain('>Cripto<')
  })
})

describe('RecargaValorStep', () => {
  const valor = (over: Partial<Parameters<typeof RecargaValorStep>[0]> = {}): string =>
    renderToStaticMarkup(
      <RecargaValorStep
        view={view}
        method="card"
        busy={false}
        error={null}
        onSubmit={noop}
        {...over}
      />
    )

  it('mostra o texto, os quatro pacotes (pontos e preço), "Outro" e o botão', () => {
    const html = valor()
    expect(html).toContain(
      'Escolha quantos pontos quer comprar. Você paga com cartão numa página segura do Stripe.'
    )
    expect(valor({ method: 'pix' })).toMatch(/>Escolha quantos pontos quer comprar\.<\/p>/)
    for (const v of ['10 pontos', '25 pontos', '50 pontos', '100 pontos', 'Outro'])
      expect(html).toContain(`>${v}<`)
    for (const v of ['R$ 10,00', 'R$ 25,00', 'R$ 50,00', 'R$ 100,00'])
      expect(html).toContain(`>${v}<`)
    expect(html).toContain('Continuar para o pagamento')
  })

  it('o resumo do escolhido: o que recebe e o que paga', () => {
    expect(valor()).toContain('10 pontos · R$ 10,00')
    expect(valor({ initialOther: '30' })).toContain('30 pontos · R$ 30,00')
  })

  it('"Outro" só aceita pontos inteiros (teclado numérico)', () => {
    const html = valor({ initialOther: '30,50' })
    expect(html).toContain('inputMode="numeric"')
    expect(html).toContain('Escolha um número inteiro de 5 a 1.000 pontos.')
    expect(html).not.toContain('30,5 pontos')
  })

  it('Enter continua: é um formulário com o botão de envio', () => {
    expect(valor()).toMatch(
      /<form[^>]*>.*<button[^>]*type="submit"[^>]*>.*Continuar para o pagamento/s
    )
  })

  it('"Outro" ilegível mostra o erro da spec', () => {
    const html = valor({ initialOther: 'abc' })
    expect(html).toContain('Escolha um número inteiro de 5 a 1.000 pontos.')
  })

  it('erro do servidor aparece como alerta', () => {
    expect(valor({ error: 'O prazo desse pagamento acabou. É só gerar outro.' })).toMatch(
      /role="alert"[^>]*>O prazo desse pagamento acabou/
    )
  })

  it('conta bloqueada desabilita o envio e diz o motivo', () => {
    const html = valor({ view: { ...view, can_top_up: false, blocked: 'guest' } })
    expect(html).toContain('Contas de convidado não podem comprar pontos.')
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
  it('cartão: o texto e o "Abrir de novo" (o "Voltar" vem da janela; cancelar é na lista)', () => {
    const html = renderToStaticMarkup(
      <RecargaAguardandoStep topUp={stripeTopUp} coins={null} onReopen={noop} />
    )
    expect(html).toContain(
      'Abrimos a página de pagamento no seu navegador. Assim que o pagamento cair, seu saldo aparece aqui.'
    )
    expect(html).toContain('Abrir de novo')
    expect(html).not.toContain('Cancelar')
  })

  it('cripto: o que precisa chegar, a taxa de rede e o incompleto, antes do endereço', () => {
    const html = renderToStaticMarkup(
      <RecargaAguardandoStep topUp={cryptoTopUp} coins={coins} onReopen={noop} />
    )
    expect(html).toMatch(
      /O valor que precisa <strong[^>]*>chegar<\/strong> é exatamente <strong[^>]*>4\.12345678 USDT<\/strong>, pela rede <strong[^>]*>BSC<\/strong>\./
    )
    const fee =
      'Carteiras e corretoras costumam descontar a taxa de rede do valor enviado. Se a sua faz isso, envie o valor mais a taxa: o que conta é o que chega no endereço.'
    const short = 'Se chegar menos, entram só os pontos proporcionais ao que chegou.'
    expect(html).toContain('25 pontos · R$ 25,00')
    expect(html).toContain(fee)
    expect(html).toContain(short)
    expect(html.indexOf(short)).toBeLessThan(html.indexOf('0xABCDEF0123456789'))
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
      <RecargaAguardandoStep topUp={{ ...cryptoTopUp, url: '' }} coins={coins} onReopen={noop} />
    )
    expect(html).not.toContain('Abrir página com QR')
  })
})

const pixTopUp: TopUp = {
  ...stripeTopUp,
  provider: 'stripe_pix',
  method: 'pix',
  url: 'https://payments.stripe.com/qr/instructions/abc',
  expires_at: '2026-12-05T12:30:00Z',
  pix: { code: '00020126580014br.gov.bcb.pix', qr: 'data:image/png;base64,iVBORw0KGgo=' }
}
const pixNow = Date.parse('2026-12-05T12:00:19Z')

describe('Pix dentro do app', () => {
  const pix = (over: Partial<Parameters<typeof PixWaiting>[0]> = {}): string =>
    renderToStaticMarkup(
      <PixWaiting
        topUp={pixTopUp}
        now={pixNow}
        copied={null}
        onCopy={noop}
        onReopen={noop}
        {...over}
      />
    )

  it('o QR (imagem do próprio servidor), o código, o valor, o prazo e o link do Stripe', () => {
    const html = pix()
    expect(html).toContain('Escaneie o QR code no app do seu banco ou copie o código Pix.')
    expect(html).toMatch(/<img[^>]*src="data:image\/png;base64,iVBORw0KGgo="/)
    expect(html).toContain('00020126580014br.gov.bcb.pix')
    expect(html).toContain('Copiar código')
    expect(html).toContain('25 pontos · R$ 25,00')
    expect(html).toContain('Expira em 29:41')
    expect(html).toContain('Abrir no site do Stripe')
    expect(html).toContain('Assim que o pagamento cair, seu saldo aparece aqui.')
  })

  it('o QR cabe numa tela de 360 px (largura fluida com teto)', () => {
    expect(pix()).toMatch(/<img[^>]*class="[^"]*w-full[^"]*max-w-60/)
  })

  it('copiado: o botão vira "Copiado" e é anunciado', () => {
    const html = pix({ copied: 'codigo' })
    expect(html).not.toContain('Copiar código')
    expect(html).toMatch(/<p[^>]*aria-live="polite"[^>]*>Copiado<\/p>/)
  })

  it('sem a imagem, segue com o código e o link', () => {
    const html = pix({ topUp: { ...pixTopUp, pix: { code: 'abc', qr: '' } } })
    expect(html).not.toContain('<img')
    expect(html).toContain('Copiar código')
  })

  it('a espera do Pix é a do Pix (não a da página do Stripe)', () => {
    const html = renderToStaticMarkup(
      <RecargaAguardandoStep topUp={pixTopUp} coins={null} onReopen={noop} />
    )
    expect(html).toContain('Copiar código')
    expect(html).not.toContain('Abrimos a página de pagamento')
  })
})

describe('RecargaStepContent', () => {
  const base: RecargaStepProps = {
    view,
    step: 'method',
    method: 'card',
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
    expect(renderToStaticMarkup(<RecargaStepContent {...base} />)).toContain('>Cartão<')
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
      /aria-live="polite"[^>]*>Pagamento recebido\. 25 pontos entraram no seu saldo\./
    )
  })

  it('o passo recebido da cripto que chegou a menos diz quanto entrou', () => {
    const topUp = { ...base.topUp!, reason: 'partial' as const, credited_cents: 1750 }
    const html = renderToStaticMarkup(<RecargaStepContent {...base} step="paid" topUp={topUp} />)
    expect(html).toMatch(
      /aria-live="polite"[^>]*>Chegou menos do que o combinado: entraram 17,5 de 25 pontos\./
    )
    expect(html).not.toContain('Pagamento recebido')
  })
})
