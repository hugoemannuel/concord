import { describe, expect, it } from 'vitest'
import {
  canvasShake,
  COLOSSUS_FROM,
  EYES_AT,
  PUNCH_FROM,
  THRUST_AT,
  collapseAt,
  crackRun,
  DETONATE_AT,
  eruptGrow,
  ERUPT_WAVES,
  fadeAt,
  fallDepth,
  fallSpeed,
  FALL_DEPTH,
  freezeAt,
  FREEZE_FROM,
  FREEZE_TO,
  geodeCounts,
  GEODE_IMPACT_MS,
  GEODE_MS,
  GEODE_TITLE_MS,
  glassDrop,
  glassRun,
  LAND_AT,
  punchAt,
  REFORM_AT,
  reformAt,
  shakeOffset,
  shardClock,
  tremorAt,
  whiteOut
} from './geodeTimeline'

describe('ritmo do marco 50', () => {
  it('seis atos em ordem, cerca de 4,7 s, dois impactos fortes', () => {
    expect(GEODE_MS).toBe(4900)
    // O colosso fica em cena pelo menos 800 ms e acende antes da última leva.
    expect(GEODE_IMPACT_MS - COLOSSUS_FROM).toBeGreaterThanOrEqual(800)
    expect(EYES_AT).toBeLessThan(ERUPT_WAVES[2])
    expect(THRUST_AT - PUNCH_FROM).toBeGreaterThanOrEqual(120)
    expect(LAND_AT).toBeLessThan(ERUPT_WAVES[0] + 100)
    expect(ERUPT_WAVES[2]).toBeLessThan(GEODE_IMPACT_MS)
    expect(GEODE_TITLE_MS).toBeGreaterThan(GEODE_IMPACT_MS)
    expect(DETONATE_AT).toBeGreaterThan(GEODE_TITLE_MS)
    expect(FREEZE_FROM).toBeGreaterThan(DETONATE_AT)
    expect(REFORM_AT).toBeGreaterThan(FREEZE_TO)
    expect(GEODE_MS - REFORM_AT).toBeGreaterThan(1000)
  })

  it('as fendas correm, o chão cede e a câmera desce até pousar', () => {
    expect(crackRun(0)).toBe(0)
    expect(crackRun(300)).toBeGreaterThan(0.2)
    expect(crackRun(700)).toBe(1)
    expect(collapseAt(500)).toBe(0)
    expect(collapseAt(1000)).toBe(1)
    expect(fallDepth(0)).toBe(0)
    expect(fallDepth(LAND_AT)).toBeCloseTo(FALL_DEPTH, 5)
    expect(fallDepth(1100)).toBeGreaterThan(fallDepth(1000))
    // A velocidade sobe e volta a zero no pouso (sem tranco).
    expect(fallSpeed(1100)).toBeGreaterThan(fallSpeed(800))
    expect(fallSpeed(LAND_AT)).toBe(0)
  })

  it('cada leva da erupção passa do tamanho e assenta em 1', () => {
    const at = ERUPT_WAVES[1]
    expect(eruptGrow(at - 1, at)).toBe(0)
    let peak = 0
    for (let t = at; t < at + 200; t += 5) peak = Math.max(peak, eruptGrow(t, at))
    expect(peak).toBeGreaterThan(1.1)
    expect(eruptGrow(at + 400, at)).toBe(1)
  })

  it('o soco chega na tela no impacto, que fica branco por menos de 2 quadros', () => {
    expect(punchAt(GEODE_IMPACT_MS - 200)).toBe(0)
    expect(punchAt(GEODE_IMPACT_MS)).toBe(1)
    expect(whiteOut(GEODE_IMPACT_MS - 1, GEODE_IMPACT_MS)).toBe(0)
    expect(whiteOut(GEODE_IMPACT_MS + 10, GEODE_IMPACT_MS)).toBe(1)
    expect(whiteOut(GEODE_IMPACT_MS + 60, GEODE_IMPACT_MS)).toBeLessThan(0.8)
    expect(whiteOut(GEODE_IMPACT_MS + 200, GEODE_IMPACT_MS)).toBe(0)
    expect(glassRun(GEODE_IMPACT_MS)).toBe(0)
    expect(glassRun(GEODE_IMPACT_MS + 200)).toBe(1)
    expect(glassDrop(GEODE_TITLE_MS)).toBeGreaterThan(0)
  })

  it('o tempo para: os estilhaços seguram a pose e voltam até o segundo impacto', () => {
    expect(shardClock(DETONATE_AT)).toBe(0)
    const frozen = shardClock(FREEZE_FROM)
    expect(frozen).toBeGreaterThan(0)
    expect(shardClock(FREEZE_FROM + 120)).toBe(frozen)
    expect(shardClock(FREEZE_TO + 100)).toBe(frozen)
    expect(freezeAt(FREEZE_FROM + 100)).toBe(1)
    expect(freezeAt(DETONATE_AT)).toBe(0)
    expect(freezeAt(REFORM_AT)).toBe(0)
    expect(FREEZE_TO - FREEZE_FROM).toBeGreaterThanOrEqual(240)
    expect(reformAt(FREEZE_TO)).toBe(0)
    expect(reformAt(REFORM_AT)).toBe(1)
  })

  it('o canvas treme no chão, no pouso e na remontagem; nunca no soco (o overlay treme)', () => {
    expect(tremorAt(300)).toBeGreaterThan(0)
    expect(canvasShake(300)).toBeGreaterThan(0)
    expect(canvasShake(LAND_AT + 20)).toBeGreaterThan(0)
    expect(canvasShake(REFORM_AT + 20)).toBeGreaterThan(10)
    expect(canvasShake(GEODE_IMPACT_MS + 20)).toBe(0)
    expect(shakeOffset(GEODE_IMPACT_MS + 20, 0)).toBe(0)
    expect(Math.abs(shakeOffset(REFORM_AT + 30, 1))).toBeLessThanOrEqual(canvasShake(REFORM_AT + 30))
  })

  it('apaga no fim', () => {
    expect(fadeAt(0)).toBe(1)
    expect(fadeAt(REFORM_AT)).toBe(1)
    expect(fadeAt(GEODE_MS)).toBe(0)
  })

  it('as partículas somam o orçamento', () => {
    for (const budget of [0, 1, 5, 8, 40, 60, 64, 80, 90]) {
      const c = geodeCounts(budget)
      expect(c.pebbles + c.chips + c.glass + c.shards + c.dust).toBe(budget)
      expect(c.glass % 2).toBe(0)
    }
  })
})
