import { describe, expect, it } from 'vitest'
import type { Palpite, PoolStake } from '../api/palpites'
import {
  heavierSide,
  keptAt,
  myOutlook,
  poolOf,
  projectedTotals,
  shares,
  shownTotals,
  trim
} from './excedente'

const s = (
  option: 'a' | 'b',
  points: number,
  excess: 'withdraw' | 'keep' = 'withdraw'
): PoolStake => ({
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

  it('500 contra 100, os dois jeitos e ao contrário', () => {
    expect(trim([s('a', 500), s('b', 100)])).toEqual([s('a', 100), s('b', 100)])
    expect(trim([s('a', 500, 'keep'), s('b', 100)])).toEqual([s('a', 500, 'keep'), s('b', 100)])
    expect(trim([s('a', 100), s('b', 500)])).toEqual([s('a', 100), s('b', 100)])
    // O leve nunca muda.
    expect(trim([s('a', 100, 'keep'), s('b', 500, 'keep')])).toEqual([
      s('a', 100, 'keep'),
      s('b', 500, 'keep')
    ])
  })

  it('escolhas misturadas e arredondamento para baixo', () => {
    const got = trim([s('a', 300, 'keep'), s('a', 200), s('a', 33), s('b', 70, 'keep'), s('b', 30)])
    expect(got.map((x) => x.points)).toEqual([300, 37, 6, 70, 30])
  })

  it('lados iguais não mudam; outro lado vazio: quem retira fica com 0', () => {
    expect(trim([s('a', 150), s('b', 100), s('b', 50)]).map((x) => x.points)).toEqual([
      150, 100, 50
    ])
    expect(trim([s('a', 120), s('a', 80, 'keep')]).map((x) => x.points)).toEqual([0, 80])
    expect(projectedTotals([s('a', 120), s('a', 80, 'keep')])).toEqual({ a: 80, b: 0 })
  })
})

describe('poolOf', () => {
  it('usa as apostas do servidor', () => {
    expect(poolOf(palpite([s('a', 500), s('b', 100)]))).toEqual([s('a', 500), s('b', 100)])
  })

  it('servidor sem as apostas: uma por lado, sem corte (projeção = totais)', () => {
    const p = { ...base, total_a: 300, total_b: 0, stakes: undefined }
    expect(poolOf(p)).toEqual([s('a', 300, 'keep')])
    expect(projectedTotals(poolOf(p))).toEqual({ a: 300, b: 0 })
  })
})

describe('shownTotals', () => {
  it('aberto: os de uma trava agora; travado: os totais', () => {
    const p = palpite([s('a', 500), s('b', 100)])
    expect(shownTotals(p)).toEqual({ a: 100, b: 100 })
    expect(shownTotals({ ...p, status: 'locked' })).toEqual({ a: 500, b: 100 })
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
  it('500 contra 100, retirar: arrisca 100 para ganhar 100, voltam 400', () => {
    const p = palpite([s('a', 500), s('b', 100)], {
      my: { option: 'a', points: 500, payout: 0, excess: 'withdraw' }
    })
    expect(myOutlook(p, 'a', 0, 'withdraw')).toEqual({
      staked: 500,
      kept: 100,
      returned: 400,
      gain: 100,
      loss: 100,
      heavy: true,
      otherEmpty: false
    })
    // Manter: arrisca 500 para ganhar os mesmos 100.
    expect(myOutlook(p, 'a', 0, 'keep')).toMatchObject({
      kept: 500,
      returned: 0,
      gain: 100,
      loss: 500
    })
  })

  it('o leve do 500 contra 100: arrisca 100 para ganhar 100 (ou 500 se o outro mantiver)', () => {
    const mine = { option: 'b' as const, points: 100, payout: 0, excess: 'withdraw' as const }
    expect(
      myOutlook(palpite([s('a', 500), s('b', 100)], { my: mine }), 'b', 0, 'withdraw')
    ).toMatchObject({
      kept: 100,
      gain: 100,
      loss: 100,
      heavy: false
    })
    expect(
      myOutlook(palpite([s('a', 500, 'keep'), s('b', 100)], { my: mine }), 'b', 0, 'withdraw')
    ).toMatchObject({ gain: 500, loss: 100 })
  })

  it('vários no lado pesado: quem mantém leva mais do bolo', () => {
    const stakes = [s('a', 300, 'keep'), s('a', 200), s('b', 100)]
    const p = palpite(stakes, { my: { option: 'a', points: 300, payout: 0, excess: 'keep' } })
    // A = 300 + 40, bolo 440: 440 × 300 ÷ 340 = 388.
    expect(myOutlook(p, 'a', 0, 'keep')).toMatchObject({ kept: 300, gain: 88, loss: 300 })
    // Retirando: fica 60, A = 100, bolo 200: 200 × 60 ÷ 100 = 120.
    expect(myOutlook(p, 'a', 0, 'withdraw')).toMatchObject({ kept: 60, returned: 240, gain: 60 })
  })

  it('pondo mais: a prévia usa o total novo e pode virar o lado pesado', () => {
    const p = palpite([s('a', 100), s('b', 50)])
    // Sem palpite ainda, 100 no b: b = 150 vira o pesado; fico com 66, o
    // outro do b com 33; bolo 199: 199 × 66 ÷ 99 = 132.
    expect(myOutlook(p, 'b', 100, 'withdraw')).toMatchObject({
      staked: 100,
      kept: 66,
      returned: 34,
      gain: 66,
      heavy: true
    })
    // 50 no b: empata, nada volta; bolo 200, b = 100, fico com 50 de 100 → 100.
    expect(myOutlook(p, 'b', 50, 'withdraw')).toMatchObject({
      kept: 50,
      returned: 0,
      gain: 50,
      heavy: false
    })
  })

  it('ninguém do outro lado: pontos só voltam', () => {
    const p = palpite([s('a', 120)], { my: { option: 'a', points: 120, payout: 0 } })
    expect(myOutlook(p, 'a', 0, 'withdraw')).toMatchObject({
      kept: 0,
      returned: 120,
      gain: 0,
      loss: 0,
      otherEmpty: true
    })
    expect(myOutlook(p, 'a', 0, 'keep')).toMatchObject({ kept: 120, gain: 0, otherEmpty: true })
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
      heavy: false,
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
