import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ApoioCharge, ApoioView } from '../api/apoio'
import ApoioAmountStep from './ApoioAmountStep'
import ApoioPixStep from './ApoioPixStep'
import ApoioPaidStep from './ApoioPaidStep'
import ApoioRanking from './ApoioRanking'
import ApoioStep from './ApoioStep'
import { ApoioRailButtonView } from './ApoioRailButton'

const view: ApoioView = {
  open: true,
  closed: false,
  ends_at: '2026-12-31T23:59:00-03:00',
  top: [
    { user_id: 'bia', username: 'bia', display_name: 'Bia', avatar_url: '', position: 1 },
    { user_id: 'cid', username: 'cid', display_name: '', avatar_url: '', position: 2 }
  ],
  my_position: 14,
  my_total_cents: 2500,
  can_donate: true,
  blocked: ''
}

const charge: ApoioCharge = {
  id: 'd1',
  amount_cents: 2500,
  qr_code: '00020126580014br.gov.bcb.pix',
  qr_base64: 'iVBORw0KGgo',
  expires_at: '2026-12-10T12:30:00Z',
  status: 'pending',
  position: 0
}

const noop = (): void => {}

const amount = (over: Partial<ApoioView> = {}, error: string | null = null): string =>
  renderToStaticMarkup(<ApoioAmountStep view={{ ...view, ...over }} busy={false} error={error} onDonate={noop} />)

describe('ApoioAmountStep', () => {
  it('mostra o título, o texto, os valores e o botão aprovados', () => {
    const html = amount()
    expect(html).toContain('Ajude a Salinha a se tornar real')
    expect(html).toContain('A Salinha é feita por pouca gente, no tempo livre. Seu apoio vai para quem faz a Salinha: manter tudo no ar e ter tempo para criar o que vem por aí.')
    for (const v of ['R$ 5', 'R$ 10', 'R$ 25', 'R$ 50', 'Outro']) expect(html).toContain(v)
    expect(html).toContain('Apoiar com Pix')
    expect(html).toContain('Ninguém vê quanto você deu, só a posição')
    expect(html).toContain('Top 10 ganha · edição única')
    expect(html).toContain('data-medal="3"') // o pódio 2, 1, 3 (o top deste teste só tem 1 e 2)
  })

  it('quem não pode apoiar vê o motivo no botão desativado', () => {
    const html = amount({ can_donate: false, blocked: 'email' })
    expect(html).toContain('Confirme seu e-mail para apoiar')
    expect(html).toMatch(/<button[^>]*disabled[^>]*>.*Confirme seu e-mail para apoiar/s)
  })

  it('mostra o erro do último envio como alerta', () => {
    expect(amount({}, 'O Pix venceu. Gere outro para apoiar.')).toMatch(/role="alert"[^>]*>O Pix venceu/)
  })
})

describe('ApoioRanking', () => {
  const ranking = (v: ApoioView): string => renderToStaticMarkup(<ApoioRanking view={v} />)

  it('lista posição e nome, sem valor de ninguém além do meu', () => {
    const html = ranking(view)
    expect(html).toContain('Top 10 agora')
    expect(html).toContain('cada um ganha a badge com o seu número')
    expect(html).toContain('data-medal="1"')
    expect(html).toContain('Bia')
    expect(html).toContain('cid')
    expect(html).toContain('Você está em 14º')
    expect(html).toContain('Fecha em 31/12 às 23h59. Quem estiver no top 10 nessa hora ganha a badge para sempre.')
    expect(html.match(/R\$/g)).toHaveLength(1) // só a minha soma
    expect(html).toContain('R$ 25,00')
  })

  it('o top 10 vai em duas colunas a partir do sm, para a janela caber na tela', () => {
    expect(ranking(view)).toMatch(/<ol[^>]*class="[^"]*sm:columns-2/)
  })

  it('o destaque é a minha linha, não a do 1º lugar', () => {
    const html = ranking({ ...view, my_position: 2 })
    const rows = html.match(/<li [^>]*>/g) ?? []
    expect(rows[0]).not.toContain('aria-current')
    expect(rows[1]).toContain('aria-current="true"')
    expect(rows[1]).toContain('border-warning')
  })

  it('na lista, sem o cartão "Você está em": só a minha soma, em uma linha', () => {
    const html = ranking({ ...view, my_position: 2 })
    expect(html).not.toContain('Você está em')
    expect(html).toContain('Seu apoio até agora: R$ 25,00')
  })

  it('Pessoa oculta: só a posição, sem nome nem foto', () => {
    const top = [{ user_id: '', username: '', display_name: '', avatar_url: '', position: 1, hidden: true }]
    const html = ranking({ ...view, top })
    expect(html).toContain('Pessoa oculta')
    expect(html).toContain('data-medal="1"')
  })

  it('sem apoio ainda', () => {
    expect(ranking({ ...view, my_position: 0, my_total_cents: 0 })).toContain('Você ainda não apoiou nesta campanha')
  })

  it('fechada, quem apoiou e ficou fora do top 10 é agradecido (não "ainda não apoiou")', () => {
    const html = ranking({ ...view, open: false, closed: true, my_position: 0, my_total_cents: 5000 })
    expect(html).toContain('Obrigado por ter apoiado a Salinha: sem gente assim, ela não existiria.')
    expect(html).not.toContain('Você ainda não apoiou')
  })

  it('fechada mostra o top 10 final', () => {
    const html = ranking({ ...view, open: false, closed: true })
    expect(html).toContain('A campanha fechou. Estes são os 10 que ganharam a badge Coração da Salinha.')
    expect(html).not.toContain('Fecha em')
  })
})

describe('ApoioPixStep', () => {
  it('mostra valor, QR, código e a espera', () => {
    const html = renderToStaticMarkup(<ApoioPixStep charge={charge} copied={false} onCopy={noop} />)
    expect(html).toContain('R$ 25,00 via Pix')
    expect(html).toContain('Escaneie no app do banco ou copie o código. Vale por 30 minutos.')
    expect(html).toContain('src="data:image/png;base64,iVBORw0KGgo"')
    expect(html).toContain('00020126580014br.gov.bcb.pix')
    expect(html).toContain('Copiar código')
    expect(html).toContain('aguardando pagamento…')
    expect(html).toContain('Pode fechar esta janela: quando cair, o Salinha Bot avisa você na DM.')
  })

  it('depois de copiar, avisa', () => {
    expect(renderToStaticMarkup(<ApoioPixStep charge={charge} copied onCopy={noop} />)).toContain('Código copiado')
  })
})

describe('ApoioPaidStep', () => {
  it('anuncia o recebimento com a posição', () => {
    const html = renderToStaticMarkup(<ApoioPaidStep position={4} onClose={noop} />)
    expect(html).toMatch(/aria-live="polite"[^>]*>.*Recebido, obrigado! Você está em 4º\./s)
  })
})

describe('ApoioRailButtonView', () => {
  it('mostra o rótulo com os dias que faltam', () => {
    const html = renderToStaticMarkup(<ApoioRailButtonView days={29} onClick={noop} />)
    expect(html).toContain('aria-label="Apoie a Salinha · fecha em 29 dias"')
  })

  it('no último dia fala "hoje"', () => {
    expect(renderToStaticMarkup(<ApoioRailButtonView days={1} onClick={noop} />)).toContain('Apoie a Salinha · fecha hoje')
  })
})

describe('ApoioStep', () => {
  const base = { view, charge, busy: false, error: null, paidPosition: 2, copied: false, onDonate: noop, onCopy: noop, onClose: noop }
  it('mostra o passo certo', () => {
    expect(renderToStaticMarkup(<ApoioStep {...base} step="amount" />)).toContain('Apoiar com Pix')
    expect(renderToStaticMarkup(<ApoioStep {...base} step="pix" />)).toContain('via Pix')
    expect(renderToStaticMarkup(<ApoioStep {...base} step="pix" charge={null} />)).toContain('Apoiar com Pix')
    expect(renderToStaticMarkup(<ApoioStep {...base} step="paid" />)).toContain('Você está em 2º')
  })
})
