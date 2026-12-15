import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Palpite, PoolStake } from '../api/palpites'
import PalpiteExcessChoice from './PalpiteExcessChoice'
import PalpiteMySummary from './PalpiteMySummary'
import PalpiteOptions from './PalpiteOptions'
import { StakeHint } from './PalpiteStakeBar'

/** Uma aposta; sem escolha, aceitou a diferença (o padrão). */
const s = (option: 'a' | 'b', points: number, excess: 'withdraw' | 'keep' = 'keep'): PoolStake => ({
  option,
  points,
  excess
})

/** Um palpite aberto com estas apostas (totais e pessoas batem com elas). */
function palpite(stakes: PoolStake[], over: Partial<Palpite> = {}): Palpite {
  const of = (o: 'a' | 'b'): PoolStake[] => stakes.filter((x) => x.option === o)
  const sum = (o: 'a' | 'b'): number => of(o).reduce((n, x) => n + x.points, 0)
  return {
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
    total_a: sum('a'),
    total_b: sum('b'),
    count_a: of('a').length,
    count_b: of('b').length,
    auto: null,
    my: null,
    stakes,
    ...over
  }
}

const noop = (): void => {}
const mine500 = { option: 'a' as const, points: 500, payout: 0, excess: 'withdraw' as const }

describe('PalpiteOptions', () => {
  it('cartões com o total, as pessoas, a barra do bolo projetado e o lado da pessoa', () => {
    const html = renderToStaticMarkup(
      <PalpiteOptions
        palpite={palpite([s('a', 500, 'withdraw'), s('b', 100)], { my: mine500 })}
        selected="a"
        canPick
        onPick={noop}
      />
    )
    expect(html).toContain('500 pts · 1 pessoa')
    expect(html).toContain('Se fechar agora: 100 pts')
    expect(html).toContain('100 pts · 1 pessoa')
    // 100 contra 100 se fechar agora: metade cada.
    expect(html.match(/width:50%/g)).toHaveLength(2)
    expect(html).toContain('Seu lado')
  })

  it('travado: a barra pelos totais e sem a projeção', () => {
    const html = renderToStaticMarkup(
      <PalpiteOptions
        palpite={palpite([s('a', 300), s('b', 100)], { status: 'locked' })}
        selected={null}
        canPick={false}
        onPick={noop}
      />
    )
    expect(html).not.toContain('Se fechar agora')
    expect(html).toContain('width:75%')
    expect(html).toContain('width:25%')
    expect(html).not.toContain('Seu lado')
  })
})

describe('PalpiteMySummary', () => {
  it('1 contra 1, 500 contra 100, retirando: números líquidos', () => {
    const html = renderToStaticMarkup(
      <PalpiteMySummary
        palpite={palpite([s('a', 500, 'withdraw'), s('b', 100)], { my: mine500 })}
      />
    )
    expect(html).toContain('Você pôs 500 em Ganha')
    expect(html).toContain('Se der Ganha: +100 pontos')
    expect(html).toContain('Se não der: −100 pontos')
    expect(html).not.toMatch(/você recebe/i)
  })

  it('aceitando (o padrão, sem escolha): arrisca os 500', () => {
    const p = palpite([s('a', 500), s('b', 100)], {
      my: { option: 'a', points: 500, payout: 0 }
    })
    const html = renderToStaticMarkup(<PalpiteMySummary palpite={p} />)
    expect(html).toContain('Se der Ganha: +100 pontos')
    expect(html).toContain('Se não der: −500 pontos')
  })

  it('ninguém do outro lado: os pontos só voltam', () => {
    const p = palpite([s('a', 120)], { my: { option: 'a', points: 120, payout: 0 } })
    const html = renderToStaticMarkup(<PalpiteMySummary palpite={p} />)
    expect(html).toContain('Ainda não tem ninguém do outro lado. Sem isso, seus pontos só voltam.')
    expect(html).not.toContain('Se der')
  })

  it('depois da trava: o que voltou e o que ficou', () => {
    const p = palpite([s('a', 100), s('b', 100)], {
      status: 'locked',
      my: {
        option: 'a',
        points: 100,
        payout: 0,
        staked: 500,
        returned: 400,
        kept: 100,
        excess: 'withdraw'
      }
    })
    const html = renderToStaticMarkup(<PalpiteMySummary palpite={p} />)
    expect(html).toContain('Você pôs 500 em Ganha')
    expect(html).toContain('Voltaram 400 pontos para você. Ficaram 100 no palpite.')
    expect(html).toContain('Se der Ganha: +100 pontos')
  })

  it('resolvido: sem as hipóteses', () => {
    const p = palpite([s('a', 100), s('b', 100)], {
      status: 'resolved',
      winner: 'a',
      my: { option: 'a', points: 100, payout: 200, staked: 100, returned: 0 }
    })
    const html = renderToStaticMarkup(<PalpiteMySummary palpite={p} />)
    expect(html).toContain('Você pôs 100 em Ganha')
    expect(html).not.toContain('Se der')
  })
})

describe('PalpiteExcessChoice', () => {
  it('as duas escolhas com a consequência; sem escolha, aceitar fica marcado', () => {
    const p = palpite([s('a', 500), s('b', 100)], { my: { option: 'a', points: 500, payout: 0 } })
    const html = renderToStaticMarkup(
      <PalpiteExcessChoice palpite={p} busy={false} onChange={noop} />
    )
    expect(html).toContain('O palpite está desbalanceado')
    expect(html).toContain('role="radiogroup"')
    expect(html).toMatch(
      /role="radio" aria-checked="true"[^>]*>.*Aceitar o palpite desbalanceado.*role="radio" aria-checked="false"[^>]*>.*Retirar o excedente/
    )
    expect(html).toContain('Você arrisca 500 para ganhar 100.')
    expect(html).toContain('Voltam 400 pontos para você e ficam 100 no palpite.')
  })

  it('retirar escolhido fica marcado', () => {
    const p = palpite([s('a', 500, 'withdraw'), s('b', 100)], { my: mine500 })
    const html = renderToStaticMarkup(
      <PalpiteExcessChoice palpite={p} busy={false} onChange={noop} />
    )
    expect(html).toMatch(/role="radio" aria-checked="false"[^>]*>.*Aceitar o palpite desbalanceado/)
    expect(html).toMatch(/role="radio" aria-checked="true"[^>]*>.*Retirar o excedente/)
  })
})

describe('StakeHint', () => {
  it('diz o quanto a mais e o ganho líquido', () => {
    const html = renderToStaticMarkup(
      <StakeHint
        palpite={palpite([s('a', 500), s('b', 100)])}
        option="b"
        amount={100}
        excess="keep"
        error={null}
      />
    )
    // Três pessoas, sem corte: bolo 700, metade do b é minha → 350, +250.
    expect(html).toContain('Pondo mais 100: se der Perde, você ganha +250 pontos.')
    expect(html).not.toMatch(/você recebe/i)
  })

  it('ninguém do outro lado: avisa que só volta', () => {
    const html = renderToStaticMarkup(
      <StakeHint
        palpite={palpite([s('a', 50)])}
        option="a"
        amount={100}
        excess="withdraw"
        error={null}
      />
    )
    expect(html).toContain('Ainda não tem ninguém do outro lado. Sem isso, seus pontos só voltam.')
  })
})
