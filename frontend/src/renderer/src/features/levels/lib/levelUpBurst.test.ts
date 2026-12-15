import { describe, expect, it } from 'vitest'
import { levelUpEffects } from './levels'
import { burstRings, burstSparks, MINI, miniFor, sparkPiece } from './levelUpBurst'

describe('burstSparks', () => {
  it('uma faísca por fx.sparks, em volta do avatar, com as cores do nível', () => {
    const fx = levelUpEffects(7)
    const sparks = burstSparks(fx, 1)
    expect(sparks).toHaveLength(fx.sparks)
    for (const s of sparks) {
      expect(Math.hypot(s.dx, s.dy)).toBeCloseTo(s.dist)
      expect(fx.colors).toContain(s.color)
    }
  })

  it('a escala afasta as faíscas', () => {
    const fx = levelUpEffects(7)
    expect(burstSparks(fx, 2)[0].dist).toBeCloseTo(burstSparks(fx, 1)[0].dist * 2)
  })
})

describe('sparkPiece', () => {
  const spark = burstSparks(levelUpEffects(7), 1)[0]

  it('subida comum: losango na cor da faísca com brilho da faixa', () => {
    const piece = sparkPiece(spark, 0, null, 1, '#abcdef')
    expect(piece.className).toBe('rotate-45 rounded-[1px]')
    expect(piece.style.background).toBe(spark.color)
    expect(piece.style.boxShadow).toBe('0 0 6px #abcdef')
    expect(String(piece.style.animation)).toMatch(/^level-spark 1000ms/)
  })

  it('faísca pequena é menor que a grande', () => {
    const small = sparkPiece({ ...spark, big: false }, 1, null, 1, '#fff')
    const big = sparkPiece({ ...spark, big: true }, 0, null, 1, '#fff')
    expect(Number(small.style.width)).toBeLessThan(Number(big.style.width))
  })

  it('marco: a forma e o movimento do marco; moeda traz o próprio fundo', () => {
    const piece = sparkPiece(spark, 0, MINI.coins, 1, '#fff')
    expect(piece.className).toBe('level-shape-coin')
    expect(piece.style.background).toBeUndefined()
    expect(String(piece.style.animation)).toMatch(/^level-mini-fall 1500ms/)
  })

  it('prisma: feixe comprido, sem brilho', () => {
    const piece = sparkPiece(spark, 0, MINI.prism, 1, '#fff')
    expect(piece.style.height).toBeCloseTo(spark.dist * 1.3)
    expect(piece.style.boxShadow).toBeUndefined()
  })
})

describe('burstRings', () => {
  it('sem marco, sem anéis', () => {
    expect(burstRings(levelUpEffects(7))).toEqual([])
    expect(miniFor(levelUpEffects(7))).toBeNull()
  })

  it('marco: ao menos um anel na cor da faixa', () => {
    const fx = levelUpEffects(10)
    expect(burstRings(fx)).toEqual([{ color: fx.tier.color, delayMs: 150 }])
  })

  it('buraco negro sai depois; lendário no arco-íris', () => {
    expect(burstRings(levelUpEffects(80))[0].delayMs).toBe(950)
    const legendary = burstRings(levelUpEffects(100))
    expect(legendary).toHaveLength(2)
    expect(legendary[0].color).not.toBe(legendary[1].color)
  })
})
