import { describe, expect, it } from 'vitest'
import { GIFT_ARTS, giftDelay, giftsFrom, giftWave, goldenDrop, MAX_GIFTS } from './giftDrop'

const MIN = 60_000
const lcg = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648
  return seed / 2147483648
}

describe('presentes que caem', () => {
  it('a primeira leva vem em 1 a 2 minutos; as seguintes, de 2 a 5 minutos', () => {
    expect(giftDelay(true, () => 0)).toBe(1 * MIN)
    expect(giftDelay(true, () => 0.999)).toBeLessThanOrEqual(2 * MIN)
    expect(giftDelay(false, () => 0)).toBe(2 * MIN)
    expect(giftDelay(false, () => 0.999)).toBeLessThanOrEqual(5 * MIN)
  })

  it('cada leva tem de 1 a 3 presentes, pequenos, dentro da janela e com ids únicos', () => {
    const sizes = new Set<number>()
    for (let s = 1; s <= 60; s++) {
      const wave = giftWave(lcg(s), s * 10)
      sizes.add(wave.length)
      expect(wave.length).toBeGreaterThanOrEqual(1)
      expect(wave.length).toBeLessThanOrEqual(MAX_GIFTS)
      expect(new Set(wave.map((g) => g.id)).size).toBe(wave.length)
      for (const g of wave) {
        expect(g.left).toBeGreaterThanOrEqual(5)
        expect(g.left).toBeLessThanOrEqual(92)
        expect(g.size).toBeGreaterThanOrEqual(40)
        expect(g.size).toBeLessThanOrEqual(54)
        expect(g.duration).toBeGreaterThanOrEqual(9)
        expect(g.duration).toBeLessThanOrEqual(14)
        expect(g.delay).toBeGreaterThanOrEqual(0)
        expect(g.delay).toBeLessThanOrEqual(3)
        expect(g.art).toBeGreaterThanOrEqual(0)
        expect(g.art).toBeLessThan(GIFT_ARTS)
        expect(Math.abs(g.sway)).toBeLessThanOrEqual(40)
        expect(Math.abs(g.spin)).toBeLessThanOrEqual(25)
        // A leva de enfeite é só de presentes comuns, sem conta no servidor.
        expect(g.kind).toBe('comum')
        expect(g.serverId).toBeUndefined()
      }
    }
    expect([...sizes].sort()).toEqual([1, 2, 3])
  })

  it('os presentes de uma leva não caem um em cima do outro', () => {
    for (let s = 1; s <= 40; s++) {
      const lefts = giftWave(lcg(s), 0).map((g) => g.left).sort((a, b) => a - b)
      for (let i = 1; i < lefts.length; i++) expect(lefts[i] - lefts[i - 1]).toBeGreaterThanOrEqual(12)
    }
  })
})

describe('presentes que o servidor mandou', () => {
  const specs = [
    { id: 'a', kind: 'comum' as const },
    { id: 'b', kind: 'raro' as const },
    { id: 'c', kind: 'comum' as const }
  ]

  it('cada um entra em cena com o id do servidor e a raridade que veio', () => {
    const gifts = giftsFrom(specs, lcg(3), 40)
    expect(gifts.map((g) => [g.id, g.serverId, g.kind])).toEqual([
      [40, 'a', 'comum'],
      [41, 'b', 'raro'],
      [42, 'c', 'comum']
    ])
    const lefts = gifts.map((g) => g.left).sort((a, b) => a - b)
    for (let i = 1; i < lefts.length; i++) expect(lefts[i] - lefts[i - 1]).toBeGreaterThanOrEqual(12)
  })

  it('o raro é maior que o comum (dá para ver de longe) e ainda cabe no dedo', () => {
    for (let s = 1; s <= 30; s++) {
      const [comum, raro] = giftsFrom([specs[0], specs[1]], lcg(s), 0)
      expect(raro.size).toBeGreaterThan(comum.size)
      expect(raro.size).toBeLessThanOrEqual(66)
    }
  })

  it('o dourado sai do saco do trenó (que está no meio da travessia), é o maior de todos e cai sem esperar', () => {
    const pass = { fromLeft: true, top: 22, rise: 4, scale: 1.2, duration: 14, golden: true }
    for (let s = 1; s <= 20; s++) {
      const gift = goldenDrop({ id: 'ouro', kind: 'dourado' }, pass, lcg(s), 7)
      expect(gift).toMatchObject({ id: 7, serverId: 'ouro', kind: 'dourado', delay: 0, fromTop: 28 })
      // Indo para a direita, o saco fica atrás: à esquerda do meio.
      expect(gift.left).toBeGreaterThanOrEqual(34)
      expect(gift.left).toBeLessThanOrEqual(40)
      expect(gift.size).toBeGreaterThanOrEqual(70)
      const back = goldenDrop({ id: 'ouro', kind: 'dourado' }, { ...pass, fromLeft: false }, lcg(s), 7)
      expect(back.left).toBeGreaterThanOrEqual(57)
      expect(back.left).toBeLessThanOrEqual(63)
    }
  })
})
