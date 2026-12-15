import { describe, expect, it } from 'vitest'
import type { Palpite, PoolStake } from '../api/palpites'
import {
  DEFAULT_EXCESS,
  heavierSide,
  isDuel,
  keptAt,
  myOutlook,
  poolOf,
  projectedTotals,
  shares,
  shownTotals,
  trim
} from './excedente'

/** Uma aposta; sem escolha, aceitou a diferença (o padrão). */
const s = (option: 'a' | 'b', points: number, excess: 'withdraw' | 'keep' = 'keep'): PoolStake => ({
  option,
  points,
  excess
})

const base: Palpite = {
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
  total_a: 0,
  total_b: 0,
  count_a: 0,
  count_b: 0,
  auto: null,
  my: null,
  stakes: []
}

/** Um palpite aberto com estas apostas (os totais batem com elas). */
function palpite(stakes: PoolStake[], over: Partial<Palpite> = {}): Palpite {
  const sum = (o: 'a' | 'b'): number =>
    stakes.filter((x) => x.option === o).reduce((n, x) => n + x.points, 0)
  return { ...base, stakes, total_a: sum('a'), total_b: sum('b'), ...over }
}

describe('a regra do excesso (mesma conta do backend, excess.go)', () => {
  it('lado mais pesado', () => {
    expect(heavierSide(500, 100)).toEqual({ side: 'a', heavy: 500, light: 100 })
    expect(heavierSide(100, 500)).toEqual({ side: 'b', heavy: 500, light: 100 })
    expect(heavierSide(150, 150).side).toBeNull()
  })

  it('quanto fica: floor(pontos × L ÷ H) para quem retira', () => {
    expect(keptAt(500, 'withdraw', 500, 100)).toBe(100)
    expect(keptAt(500, 'keep', 500, 100)).toBe(500)
    expect(keptAt(200, 'withdraw', 533, 100)).toBe(37)
    expect(keptAt(10, 'withdraw', 510, 10)).toBe(0)
    expect(keptAt(100, 'withdraw', 0, 0)).toBe(100)
  })

  it('sem escolha até a trava, a pessoa aceitou a diferença', () => {
    expect(DEFAULT_EXCESS).toBe('keep')
  })

  it('1 contra 1 é uma pessoa com pontos de cada lado', () => {
    expect(isDuel([s('a', 300), s('b', 50)])).toBe(true)
    expect(isDuel([s('a', 300), s('b', 50), s('b', 5)])).toBe(false)
    expect(isDuel([s('a', 300), s('a', 50)])).toBe(false)
    expect(isDuel([s('a', 300)])).toBe(false)
    expect(isDuel([])).toBe(false)
  })

  it('1 contra 1, 300 contra 50: aceitar não muda; retirar fica com o que o outro cobre', () => {
    expect(trim([s('a', 50), s('b', 300)])).toEqual([s('a', 50), s('b', 300)])
    expect(trim([s('a', 50), s('b', 300, 'withdraw')])).toEqual([
      s('a', 50),
      s('b', 50, 'withdraw')
    ])
    expect(trim([s('a', 500, 'withdraw'), s('b', 100)])).toEqual([
      s('a', 100, 'withdraw'),
      s('b', 100)
    ])
    // O leve nunca muda, mesmo retirando.
    expect(trim([s('a', 100, 'withdraw'), s('b', 500)])).toEqual([
      s('a', 100, 'withdraw'),
      s('b', 500)
    ])
    // Lados iguais.
    expect(trim([s('a', 150, 'withdraw'), s('b', 150, 'withdraw')]).map((x) => x.points)).toEqual([
      150, 150
    ])
  })

  it('com mais de duas pessoas não há regra: ninguém é cortado, nem quem escolheu retirar', () => {
    // O print do dono: 50 e 5 em Ganha, 200 em Perde.
    const print = [s('a', 50), s('a', 5), s('b', 200, 'withdraw')]
    expect(trim(print).map((x) => x.points)).toEqual([50, 5, 200])
    expect(projectedTotals(print)).toEqual({ a: 55, b: 200 })
    // 2 pessoas com 100 em Ganha, 3 com 1.000 em Perde.
    const many = [
      s('a', 60, 'withdraw'),
      s('a', 40),
      s('b', 500, 'withdraw'),
      s('b', 300),
      s('b', 200, 'withdraw')
    ]
    expect(projectedTotals(many)).toEqual({ a: 100, b: 1000 })
    // Duas pessoas do mesmo lado não são um 1 contra 1.
    expect(projectedTotals([s('a', 120, 'withdraw'), s('a', 80)])).toEqual({ a: 200, b: 0 })
  })
})

describe('poolOf', () => {
  it('usa as apostas do servidor', () => {
    expect(poolOf(palpite([s('a', 500, 'withdraw'), s('b', 100)]))).toEqual([
      s('a', 500, 'withdraw'),
      s('b', 100)
    ])
  })

  it('servidor sem as apostas: uma por lado, sem corte (projeção = totais)', () => {
    const p = { ...base, total_a: 300, total_b: 0, stakes: undefined }
    expect(poolOf(p)).toEqual([s('a', 300, 'keep')])
    expect(projectedTotals(poolOf(p))).toEqual({ a: 300, b: 0 })
  })
})

describe('shownTotals', () => {
  it('aberto: os de uma trava agora; travado: os totais', () => {
    const p = palpite([s('a', 500, 'withdraw'), s('b', 100)])
    expect(shownTotals(p)).toEqual({ a: 100, b: 100 })
    expect(shownTotals({ ...p, status: 'locked' })).toEqual({ a: 500, b: 100 })
  })

  it('aberto com mais de duas pessoas: os totais', () => {
    const p = palpite([s('a', 50), s('a', 5), s('b', 200, 'withdraw')])
    expect(shownTotals(p)).toEqual({ a: 55, b: 200 })
  })
})

describe('shares', () => {
  it('a parte de cada lado no bolo, somando 100', () => {
    expect(shares({ a: 100, b: 100 })).toEqual({ a: 50, b: 50 })
    expect(shares({ a: 2, b: 1 })).toEqual({ a: 67, b: 33 })
    expect(shares({ a: 0, b: 0 })).toEqual({ a: 0, b: 0 })
  })
})

describe('myOutlook: o que acontece com a pessoa (aberto: se travasse agora)', () => {
  it('1 contra 1, 300 contra 50, o pesado: aceitando arrisca 300 para ganhar 50; retirando, 50', () => {
    const p = palpite([s('a', 50), s('b', 300)], {
      my: { option: 'b', points: 300, payout: 0, excess: 'keep' }
    })
    expect(myOutlook(p, 'b', 0, 'keep')).toEqual({
      staked: 300,
      kept: 300,
      returned: 0,
      gain: 50,
      loss: 300,
      unbalanced: true,
      otherEmpty: false
    })
    expect(myOutlook(p, 'b', 0, 'withdraw')).toMatchObject({
      kept: 50,
      returned: 250,
      gain: 50,
      loss: 50,
      unbalanced: true
    })
  })

  it('1 contra 1, o leve: leva os 300 se o outro aceitar, 50 se ele retirar', () => {
    const mine = { option: 'a' as const, points: 50, payout: 0, excess: 'keep' as const }
    expect(
      myOutlook(palpite([s('a', 50), s('b', 300)], { my: mine }), 'a', 0, 'keep')
    ).toMatchObject({ kept: 50, returned: 0, gain: 300, loss: 50, unbalanced: false })
    expect(
      myOutlook(palpite([s('a', 50), s('b', 300, 'withdraw')], { my: mine }), 'a', 0, 'keep')
    ).toMatchObject({ gain: 50, loss: 50, unbalanced: false })
  })

  it('o print do dono, 55 contra 200 com três pessoas: quem pôs 50 leva a parte dele do bolo', () => {
    const stakes = [s('a', 50), s('a', 5), s('b', 200, 'withdraw')]
    const mine = palpite(stakes, { my: { option: 'a', points: 50, payout: 0, excess: 'keep' } })
    // Bolo 255 × 50 ÷ 55 = 231: +181 (e não +50).
    expect(myOutlook(mine, 'a', 0, 'keep')).toMatchObject({
      kept: 50,
      returned: 0,
      gain: 181,
      loss: 50,
      unbalanced: false
    })
    // Pondo mais 50: 305 × 100 ÷ 105 = 290 → +190.
    expect(myOutlook(mine, 'a', 50, 'keep')).toMatchObject({ staked: 100, kept: 100, gain: 190 })
    // Quem está sozinho no lado pesado não escolhe nada e nada volta.
    const other = palpite(stakes, {
      my: { option: 'b', points: 200, payout: 0, excess: 'withdraw' }
    })
    expect(myOutlook(other, 'b', 0, 'withdraw')).toMatchObject({
      kept: 200,
      returned: 0,
      gain: 55,
      loss: 200,
      unbalanced: false
    })
  })

  it('vários acertando: cada um leva na proporção do que pôs (95 e 5 dividem 200)', () => {
    const stakes = [s('a', 95), s('a', 5), s('b', 200)]
    const big = palpite(stakes, { my: { option: 'a', points: 95, payout: 0 } })
    const small = palpite(stakes, { my: { option: 'a', points: 5, payout: 0 } })
    expect(myOutlook(big, 'a', 0, 'keep').gain).toBe(190)
    expect(myOutlook(small, 'a', 0, 'keep').gain).toBe(10)
  })

  it('pondo mais: a prévia usa o total novo', () => {
    // Terceira pessoa entrando: sem corte. b = 150, bolo 250 × 100 ÷ 150 = 166.
    const three = palpite([s('a', 100), s('b', 50)])
    expect(myOutlook(three, 'b', 100, 'keep')).toMatchObject({
      staked: 100,
      kept: 100,
      returned: 0,
      gain: 66,
      unbalanced: false
    })
    // Segunda pessoa entrando com mais que a primeira: vira um 1 contra 1 desbalanceado.
    const two = palpite([s('a', 100)])
    expect(myOutlook(two, 'b', 300, 'keep')).toMatchObject({
      staked: 300,
      kept: 300,
      gain: 100,
      unbalanced: true
    })
    expect(myOutlook(two, 'b', 100, 'keep')).toMatchObject({ gain: 100, unbalanced: false })
  })

  it('ninguém do outro lado: nada volta na trava e não há o que ganhar', () => {
    const p = palpite([s('a', 120)], { my: { option: 'a', points: 120, payout: 0 } })
    expect(myOutlook(p, 'a', 0, 'withdraw')).toMatchObject({
      kept: 120,
      returned: 0,
      gain: 0,
      unbalanced: false,
      otherEmpty: true
    })
  })

  it('travado: o que o servidor diz que voltou e ficou, e o ganho sobre os totais', () => {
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
    expect(myOutlook(p, 'a', 50, 'keep')).toEqual({
      staked: 500,
      kept: 100,
      returned: 400,
      gain: 100,
      loss: 100,
      unbalanced: false,
      otherEmpty: false
    })
  })

  it('travado com servidor antigo (sem staked/returned): o que está no palpite', () => {
    const p = palpite([s('a', 100), s('b', 300)], {
      status: 'locked',
      my: { option: 'a', points: 100, payout: 0 }
    })
    expect(myOutlook(p, 'a', 0, 'withdraw')).toMatchObject({
      staked: 100,
      kept: 100,
      returned: 0,
      gain: 300
    })
  })
})
