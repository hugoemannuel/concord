import type { Spark } from './fireworks'
import { sparkFrame } from './sparkFrame'

const spark: Spark = { angle: 90, distance: 100, size: 6, color: 0, delay: 100, life: 1000 }

describe('uma faísca no tempo', () => {
  it('só existe entre sair e acabar', () => {
    expect(sparkFrame(spark, 50)).toBeNull()
    expect(sparkFrame(spark, 1101)).toBeNull()
  })

  it('sai do centro, vai até a distância e apaga caindo um pouco', () => {
    expect(sparkFrame(spark, 100)).toMatchObject({ y: 0, alpha: 1 })
    const far = sparkFrame(spark, 750)!
    expect(far.y).toBeCloseTo(100)
    expect(far.x).toBeCloseTo(0)
    expect(far.alpha).toBe(1)
    const end = sparkFrame(spark, 1100)!
    expect(end.y).toBeCloseTo(128)
    expect(end.alpha).toBeCloseTo(0)
    expect(end.r).toBeLessThan(far.r)
  })
})
