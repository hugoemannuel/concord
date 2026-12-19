import { describe, expect, it } from 'vitest'
import type { FlybyPass } from './flyby'
import { giftWave } from './giftDrop'
import { fromSleigh, handLeft, sleighWave, swoopAt } from './sleighDrop'

/** Um "aleatório" determinístico. */
const lcg = (seed: number) => {
  let s = seed
  return () => {
    s = (s * 1103515245 + 12345) % 2 ** 31
    return s / 2 ** 31
  }
}
const pass: FlybyPass = { fromLeft: true, top: 20, rise: 6, scale: 1, duration: 12, golden: false }

describe('presentes que o trenó solta', () => {
  it('a mão do Papai Noel fica sobre o saco, atrás: no meio da travessia, à esquerda do meio indo para a direita e à direita voltando', () => {
    expect(handLeft(pass, 0.5)).toBeCloseTo(39.4, 0)
    expect(handLeft({ ...pass, fromLeft: false }, 0.5)).toBeCloseTo(56.8, 0)
    // Anda junto com o trenó.
    expect(handLeft(pass, 0.7)).toBeGreaterThan(handLeft(pass, 0.3))
    expect(handLeft({ ...pass, fromLeft: false }, 0.7)).toBeLessThan(
      handLeft({ ...pass, fromLeft: false }, 0.3)
    )
  })

  it('cada presente sai da mão do Papai Noel na hora, um depois do outro, dentro da janela, jogado para trás', () => {
    for (let s = 1; s <= 40; s++) {
      for (const fromLeft of [true, false]) {
        const p = { ...pass, fromLeft }
        const gifts = fromSleigh(giftWave(lcg(s), 10), p, lcg(s + 99))
        const delays = gifts.map((g) => g.delay)
        expect([...delays].sort((a, b) => a - b)).toEqual(delays)
        for (const g of gifts) {
          const f = g.delay / p.duration
          // Entre 30% e 80% da travessia: o trenó já entrou e ainda não saiu.
          expect(f).toBeGreaterThanOrEqual(0.29)
          expect(f).toBeLessThanOrEqual(0.81)
          expect(Math.abs(g.left - handLeft(p, f))).toBeLessThanOrEqual(0.6)
          expect(g.sleigh).toBe(true)
          // A posição exata sai no CSS, com a largura de verdade do trenó: vai junto o que ele precisa.
          expect(g.toss).toEqual({
            f: expect.closeTo(f, 2),
            fromLeft,
            top: p.top,
            rise: p.rise,
            scale: p.scale,
            swoop: swoopAt(g.toss?.f ?? 0)
          })
          expect(Math.sign(g.tossX ?? 0)).toBe(fromLeft ? -1 : 1)
          expect(g.left).toBeGreaterThanOrEqual(5)
          expect(g.left).toBeLessThanOrEqual(92)
          // Da altura do saco: abaixo do topo do trenó, seguindo a subida ou descida.
          expect(Math.abs((g.fromTop ?? 0) - (p.top + 1 + p.rise * f))).toBeLessThanOrEqual(1)
        }
      }
    }
  })

  it('mantém id, raridade, id do servidor e tamanho de cada presente', () => {
    const wave = giftWave(lcg(5), 30).map((g, i) => ({ ...g, serverId: `s${i}` }))
    const out = fromSleigh(wave, pass, lcg(7))
    expect(out.map((g) => [g.id, g.kind, g.serverId, g.size, g.art])).toEqual(
      wave.map((g) => [g.id, g.kind, g.serverId, g.size, g.art])
    )
  })

  it('a leva do trenó comum: 1 ou 2 presentes de enfeite (não contam: quem conta é a leva do servidor)', () => {
    for (let s = 1; s <= 30; s++) {
      const gifts = sleighWave(pass, lcg(s), 100)
      expect(gifts.length).toBeGreaterThanOrEqual(1)
      expect(gifts.length).toBeLessThanOrEqual(2)
      expect(gifts.every((g) => g.kind === 'comum' && g.serverId === undefined && g.sleigh)).toBe(
        true
      )
      expect(gifts.map((g) => g.id)).toEqual(gifts.map((_, i) => 100 + i))
    }
  })

  it('o sobe e desce do voo: no alto no começo e no meio de cada onda, embaixo a um quarto', () => {
    expect(swoopAt(0)).toBe(-2.4)
    expect(swoopAt(0.25)).toBe(2.4)
    expect(swoopAt(0.5)).toBe(-2.4)
    expect(Math.abs(swoopAt(0.125))).toBeLessThan(0.1)
  })

  it('sem presentes, nada', () => {
    expect(fromSleigh([], pass)).toEqual([])
  })
})
