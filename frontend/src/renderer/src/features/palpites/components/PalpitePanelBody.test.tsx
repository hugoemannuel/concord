import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Palpite, PointsView } from '../api/palpites'
import PalpitePanelBody, { type PanelBodyProps } from './PalpitePanelBody'

const palpite: Palpite = {
  id: 'p1',
  call_id: 'c1',
  sharer_id: 'mugis',
  opener_id: 'ana',
  question: 'Mugis ganha essa?',
  option_a: 'Ganha',
  option_b: 'Perde',
  mode: 'manual',
  status: 'open',
  winner: '',
  closes_at: '2026-12-03T12:03:00Z',
  created_at: '2026-12-03T12:00:00Z',
  total_a: 1240,
  total_b: 380,
  count_a: 4,
  count_b: 2,
  auto: null,
  my: null
}

const points: PointsView = {
  enabled: true,
  points: 860,
  balance_cents: 86000,
  min_stake: 5,
  max_stake: 1000000000,
  no_max_stake: true,
  windows: [60, 180, 300, 600],
  can_play: true,
  blocked: ''
}

const noop = (): void => {}
const actions = {
  onCreate: noop,
  onStake: noop,
  onExcess: noop,
  onAcceptCancel: noop,
  onRefuseCancel: noop,
  onLock: noop,
  onResolve: noop,
  onCancel: noop
}

const render = (over: Partial<PanelBodyProps> = {}, p: Partial<Palpite> | null = {}): string =>
  renderToStaticMarkup(
    <PalpitePanelBody
      palpite={p && { ...palpite, ...p }}
      points={points}
      myId="bia"
      canModerate={false}
      now={Date.parse('2026-12-03T12:00:46Z')}
      busy={false}
      error={null}
      actions={actions}
      {...over}
    />
  )

describe('PalpitePanelBody', () => {
  it('sem palpite: convida a abrir e mostra o saldo e o aviso dos pontos', () => {
    const html = render({}, null)
    expect(html).toContain('Nenhum palpite nessa live ainda.')
    expect(html).toContain('Abrir palpite')
    expect(html).toContain('Seus pontos: 860')
    expect(html).toContain('Pontos não valem dinheiro: não podem ser sacados nem vendidos.')
    expect(html).not.toContain('não são comprados')
    expect(html).not.toContain('Você ganha assistindo')
  })

  it('conta que não pode palpitar vê o motivo e não abre palpite', () => {
    const html = render({ points: { ...points, can_play: false, blocked: 'guest' } }, null)
    expect(html).toContain('Contas de convidado só olham os palpites.')
    expect(html).not.toContain('Abrir palpite')
  })

  it('aberto: pergunta, prazo, totais, valores rápidos e prévia', () => {
    const html = render()
    expect(html).toContain('Mugis ganha essa?')
    expect(html).toContain('Palpites fecham em 02:14')
    expect(html).toContain('1.240 pts · 4 pessoas')
    expect(html).toContain('380 pts · 2 pessoas')
    for (const v of ['5', '10', '25', '50']) expect(html).toContain(`>${v}</button>`)
    expect(html).toContain('Outro valor')
    expect(html).toContain('Escolha uma opção.')
    expect(html).toContain('Palpitar')
    expect(html).toContain('aria-live="polite"')
    // Já tem palpite ativo: não oferece abrir outro.
    expect(html).not.toContain('Abrir palpite')
  })

  it('sem pontos: vê tudo, mas valores, campo e Palpitar ficam travados, com uma linha só', () => {
    const html = render({ points: { ...points, points: 0, balance_cents: 0 } })
    expect(html).toContain('Você ainda não tem pontos para palpitar.')
    expect(html).toContain('Mugis ganha essa?')
    expect(html).toContain('1.240 pts · 4 pessoas')
    expect(html).toContain('Palpites fecham em 02:14')
    expect(html).toContain('Seus pontos: 0')
    for (const v of ['5', '10', '25', '50']) {
      expect(html).toMatch(new RegExp(`<button[^>]*disabled=""[^>]*>${v}</button>`))
    }
    expect(html).toMatch(
      /<input[^>]*disabled=""[^>]*placeholder="Outro valor"|<input[^>]*placeholder="Outro valor"[^>]*disabled=""/
    )
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Palpitar<\/button>/)
    expect(html).not.toContain('Escolha uma opção.')
    // Nada sobre como conseguir pontos, nem créditos.
    expect(html).not.toMatch(/crédito|comprar|ganhe/i)
  })

  it('sem pontos ainda pode abrir palpite', () => {
    const html = render({ points: { ...points, points: 0, balance_cents: 0 } }, null)
    expect(html).toContain('Abrir palpite')
    expect(html).not.toMatch(/<button[^>]*disabled=""[^>]*>.*Abrir palpite/)
  })

  it('abaixo do mínimo conta como sem pontos', () => {
    expect(render({ points: { ...points, points: 4, balance_cents: 499 } })).toContain(
      'Você ainda não tem pontos para palpitar.'
    )
    expect(render({ points: { ...points, points: 5, balance_cents: 500 } })).not.toContain(
      'Você ainda não tem pontos para palpitar.'
    )
  })

  it('saldo exato com fração (cripto parcial) e negativo', () => {
    expect(render({ points: { ...points, points: 112, balance_cents: 11258 } }, null)).toContain(
      'Seus pontos: 112,58'
    )
    const negative = render({ points: { ...points, points: -3, balance_cents: -250 } })
    expect(negative).toContain('Seus pontos: −2,5')
    expect(negative).toContain('Você ainda não tem pontos para palpitar.')
  })

  it('pontos nunca aparecem como dinheiro', () => {
    const html = render()
    expect(html).not.toMatch(/R\$|US\$|€/)
  })

  it('quem já palpitou num lado vê quanto pôs e o outro lado travado', () => {
    const html = render({}, { my: { option: 'a', points: 50, payout: 0 } })
    expect(html).toContain('Você pôs 50')
    const perde = html.slice(
      html.lastIndexOf('<button', html.indexOf('Perde')),
      html.indexOf('Perde')
    )
    expect(perde).toContain('disabled=""')
    // Lado já escolhido: a prévia sai direto (sem pedir a opção).
    expect(html).toContain('Escolha quanto palpitar.')
  })

  it('travado: aviso no aria-live, sem valores', () => {
    const html = render({}, { status: 'locked' })
    expect(html).toContain('Palpites fechados. Aguardando o resultado.')
    expect(html).not.toContain('Palpitar')
    expect(html).not.toContain('Palpites fecham em')
  })

  it('resolvido: resultado da pessoa e a opção vencedora marcada', () => {
    const html = render(
      {},
      { status: 'resolved', winner: 'a', my: { option: 'a', points: 50, payout: 120 } }
    )
    expect(html).toContain('Deu Ganha! Você ganhou 120 pontos.')
    expect(html).toContain('border-success')
    expect(html).toContain('Abrir palpite')
  })

  it('cancelado devolve os pontos', () => {
    const html = render({}, { status: 'cancelled', my: { option: 'a', points: 50, payout: 50 } })
    expect(html).toContain('Palpite cancelado. Seus pontos voltaram.')
  })

  it('automático: de qual conta vem o resultado e a espera da partida (nada sobre outros jogadores)', () => {
    const html = render({}, { mode: 'lol', auto: { riot_id: 'Mugis#BR1', state: 'waiting' } })
    expect(html).toContain('Resultado automático pela conta Mugis#BR1 (LoL)')
    expect(html).toContain('Aguardando a partida começar…')
    const inGame = render({}, { mode: 'lol', auto: { riot_id: 'Mugis#BR1', state: 'in_game' } })
    expect(inGame).not.toContain('Aguardando a partida')
  })

  it('automático no TFT: a conta com (TFT) e sem marcar resultado', () => {
    const tft = { mode: 'tft' as const, auto: { riot_id: 'Mugis#BR1', state: 'in_game' as const } }
    const html = render({ myId: 'ana' }, tft)
    expect(html).toContain('Resultado automático pela conta Mugis#BR1 (TFT)')
    expect(html).not.toContain('(LoL)')
    expect(html).not.toContain('Marcar resultado')
    expect(html).not.toContain('>Cancelar<')
  })

  it('automático no Dota 2: aguarda o resultado (não o começo) e mostra as regras', () => {
    const dota = {
      mode: 'dota' as const,
      auto: { riot_id: 'Tenacious', state: 'waiting' as const }
    }
    const html = render({ myId: 'ana' }, { ...dota, status: 'locked' })
    expect(html).toContain('Resultado automático pela conta Tenacious (Dota 2)')
    expect(html).toContain('Aguardando o fim da partida…')
    expect(html).not.toContain('Aguardando a partida começar')
    expect(html).toContain('A partida precisa começar em até 15 min')
    expect(html).not.toContain('Marcar resultado')
    const done = render(
      {},
      {
        ...dota,
        status: 'resolved',
        winner: 'a',
        auto: { riot_id: 'Tenacious', state: 'finished' }
      }
    )
    expect(done).not.toContain('Aguardando')
    expect(done).not.toContain('15 min')
  })

  it('quem abriu ou transmite vê travar, marcar resultado e cancelar', () => {
    for (const myId of ['ana', 'mugis']) {
      const html = render({ myId })
      expect(html).toContain('Travar')
      expect(html).toContain('Marcar resultado')
      expect(html).toContain('Cancelar')
    }
    const other = render({ myId: 'bia' })
    expect(other).not.toContain('Travar')
    expect(other).not.toContain('Marcar resultado')
  })

  it('quem modera a call vê só o cancelar', () => {
    const html = render({ myId: 'bia', canModerate: true })
    expect(html).toContain('Cancelar')
    expect(html).not.toContain('Travar')
    expect(html).not.toContain('Marcar resultado')
    expect(render({ myId: 'bia', canModerate: true }, { status: 'resolved' })).not.toContain(
      'Cancelar'
    )
  })

  it('no LoL com a partida achada, quem abriu trava mas não cancela; quem modera cancela', () => {
    const inGame = {
      mode: 'lol' as const,
      auto: { riot_id: 'Mugis#BR1', state: 'in_game' as const }
    }
    const opener = render({ myId: 'ana' }, inGame)
    expect(opener).toContain('Travar')
    expect(opener).not.toContain('Cancelar')
    // Travado: quem transmite só pede ao outro lado.
    const locked = render({ myId: 'mugis' }, { ...inGame, status: 'locked' })
    expect(locked).not.toContain('>Cancelar<')
    expect(locked).toContain('Pedir cancelamento')
    expect(render({ myId: 'bia', canModerate: true }, inGame)).toContain('Cancelar')
    const waiting = { ...inGame, auto: { riot_id: 'Mugis#BR1', state: 'waiting' as const } }
    expect(render({ myId: 'ana' }, waiting)).toContain('Cancelar')
  })

  it('no LoL não tem marcar resultado; travado não tem travar', () => {
    expect(render({ myId: 'ana' }, { mode: 'lol' })).not.toContain('Marcar resultado')
    const locked = render({ myId: 'ana' }, { status: 'locked' })
    expect(locked).not.toContain('Travar')
    expect(locked).toContain('Marcar resultado')
  })

  it('1 contra 1 desbalanceado: o lado pesado vê o aviso com as duas escolhas; o leve, não', () => {
    const stakes = [
      { option: 'a' as const, points: 50, excess: 'keep' as const },
      { option: 'b' as const, points: 300, excess: 'keep' as const }
    ]
    const base = { stakes, total_a: 50, total_b: 300, count_a: 1, count_b: 1 }
    const heavy = render(
      {},
      { ...base, my: { option: 'b', points: 300, payout: 0, excess: 'keep' } }
    )
    expect(heavy).toContain('O palpite está desbalanceado')
    expect(heavy).toMatch(/role="radio" aria-checked="true"[^>]*>.*Aceitar o palpite desbalanceado/)
    expect(heavy).toContain('Retirar o excedente')
    expect(heavy).toContain('Você pôs 300 em Perde')
    expect(heavy).toContain('Se der Perde: +50 pontos')
    expect(heavy).toContain('Se não der: −300 pontos')
    const light = render(
      {},
      { ...base, my: { option: 'a', points: 50, payout: 0, excess: 'keep' } }
    )
    expect(light).not.toContain('O palpite está desbalanceado')
    expect(light).toContain('Se der Ganha: +300 pontos')
    // Travado: nada de escolher.
    expect(
      render({}, { ...base, status: 'locked', my: { option: 'b', points: 300, payout: 0 } })
    ).not.toContain('O palpite está desbalanceado')
  })

  it('com mais de duas pessoas não há aviso nem corte: o print do dono dá +181, não +50', () => {
    const stakes = [
      { option: 'a' as const, points: 50, excess: 'keep' as const },
      { option: 'a' as const, points: 5, excess: 'keep' as const },
      { option: 'b' as const, points: 200, excess: 'withdraw' as const }
    ]
    const base = { stakes, total_a: 55, total_b: 200, count_a: 2, count_b: 1 }
    const mine = render({}, { ...base, my: { option: 'a', points: 50, payout: 0, excess: 'keep' } })
    expect(mine).toContain('Se der Ganha: +181 pontos')
    expect(mine).toContain('Se não der: −50 pontos')
    expect(mine).not.toContain('Se fechar agora')
    expect(mine).not.toContain('O palpite está desbalanceado')
    // Quem está sozinho no lado pesado também não vê aviso nenhum.
    const heavy = render(
      {},
      { ...base, my: { option: 'b', points: 200, payout: 0, excess: 'withdraw' } }
    )
    expect(heavy).not.toContain('O palpite está desbalanceado')
    expect(heavy).not.toContain('Retirar o excedente')
    expect(heavy).toContain('Se não der: −200 pontos')
  })

  it('travado com devolução: o aviso do estado diz o que voltou', () => {
    const html = render(
      {},
      {
        status: 'locked',
        total_a: 100,
        total_b: 100,
        my: { option: 'a', points: 100, payout: 0, staked: 500, returned: 400 }
      }
    )
    expect(html).toMatch(
      /aria-live="polite"[^>]*>.*Palpites fechados\. Aguardando o resultado\. Voltaram 400 pontos para você\. Ficaram 100 no palpite\./
    )
  })

  it('o que quem abriu pode fazer fica numa seção à parte, embaixo', () => {
    const html = render({ myId: 'ana' })
    expect(html).toContain('aria-label="Gerenciar palpite"')
    expect(html.indexOf('Gerenciar')).toBeGreaterThan(html.indexOf('Palpitar'))
  })

  it('pedido de cancelamento: quem foi perguntado vê quem pediu e responde, no topo', () => {
    const asked = {
      status: 'locked' as const,
      my: { option: 'b' as const, points: 100, payout: 0 },
      cancel_request: { by: 'caio', accepted: 0, needed: 1, mine: 'pending' as const }
    }
    const html = render({ nameOf: (id: string) => (id === 'caio' ? 'Caio' : id) }, asked)
    expect(html).toContain('Caio pediu para cancelar o palpite.')
    expect(html).toContain('>Aceitar<')
    expect(html).toContain('>Recusar<')
    expect(html.indexOf('Caio pediu')).toBeLessThan(html.indexOf('Mugis ganha essa?'))
  })

  it('pedido de cancelamento: quem pediu vê quantos faltam; o resto, só que foi pedido', () => {
    const req = { by: 'bia', accepted: 1, needed: 2, mine: 'requested' as const }
    const mine = render({}, { status: 'locked', cancel_request: req })
    expect(mine).toContain('Pedido de cancelamento enviado. Falta o outro lado aceitar (1 de 2).')
    expect(mine).not.toContain('>Aceitar<')
    // Com pedido pendente, ninguém pede de novo.
    expect(mine).not.toContain('Pedir cancelamento')
    const other = render(
      { myId: 'duda' },
      { status: 'locked', cancel_request: { ...req, mine: 'none' } }
    )
    expect(other).toContain('Cancelamento pedido. Aguardando o outro lado.')
    const refused = render(
      {},
      { status: 'locked', cancel_refused: { by: 'bia', retry_at: '2026-12-03T12:10:00Z' } }
    )
    expect(refused).toContain('O outro lado não aceitou cancelar.')
  })

  it('travado: quem modera sem palpite cancela direto; com palpite, pede', () => {
    const free = render({ myId: 'mod', canModerate: true }, { status: 'locked' })
    expect(free).toContain('>Cancelar<')
    const staked = render(
      { myId: 'mod', canModerate: true },
      { status: 'locked', my: { option: 'a', points: 50, payout: 0 } }
    )
    expect(staked).toContain('Pedir cancelamento')
    expect(staked).not.toContain('>Cancelar<')
  })

  it('erro do servidor em role=alert', () => {
    expect(render({ error: 'Os palpites já fecharam.' })).toMatch(
      /role="alert"[^>]*>Os palpites já fecharam\./
    )
  })
})
