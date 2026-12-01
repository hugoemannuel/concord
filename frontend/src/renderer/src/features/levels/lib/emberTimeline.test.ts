import { describe, expect, it } from 'vitest'
import {
  ASH_FROM,
  boltAt,
  BREATH_FROM,
  breathAt,
  BURN_TO,
  COIL,
  coilAt,
  columnAt,
  COOL,
  coolAt,
  EMBER_IMPACT_MS,
  EMBER_MS,
  EMBER_TITLE_MS,
  emberCounts,
  ERUPT_AT,
  eruptAt,
  fadeAt,
  flashAt,
  holeAt,
  lavaAt,
  MOUTH,
  mouthAt,
  NOVA_AT,
  novaShakeAt,
  PASS_DIVE,
  PASS_FAR,
  PASS_FRONT,
  passAt,
  phoenixAt,
  POUR,
  pourAt,
  pulseAt,
  quakeAt,
  SHOCK_FROM,
  SHOCK_TO,
  worldAt
} from './emberTimeline'

describe('linha do tempo do marco 60', () => {
  it('os sete atos vêm na ordem pedida e cabem na duração', () => {
    const order = [
      ERUPT_AT,
      SHOCK_FROM,
      PASS_FAR[0],
      PASS_DIVE[0],
      PASS_FRONT[0],
      MOUTH[0],
      BREATH_FROM,
      EMBER_IMPACT_MS,
      POUR[0],
      BURN_TO,
      EMBER_TITLE_MS,
      COOL[1],
      NOVA_AT,
      ASH_FROM,
      EMBER_MS
    ]
    for (let i = 1; i < order.length; i++) expect(order[i], String(i)).toBeGreaterThan(order[i - 1])
    expect(PASS_FAR[1]).toBeGreaterThan(PASS_DIVE[0])
    expect(SHOCK_TO).toBeLessThan(PASS_DIVE[0])
    expect(PASS_FRONT[1]).toBe(EMBER_IMPACT_MS)
    expect(COIL[1]).toBe(NOVA_AT)
    expect(EMBER_MS).toBeGreaterThanOrEqual(5000)
  })

  it('o chão treme o tempo todo até o papel queimar, com picos na explosão e no rugido', () => {
    for (let t = 0; t < EMBER_IMPACT_MS; t += 50) expect(quakeAt(t), String(t)).toBeGreaterThanOrEqual(0.2)
    expect(quakeAt(ERUPT_AT + 80)).toBeGreaterThan(quakeAt(400) + 0.5)
    expect(quakeAt(EMBER_IMPACT_MS - 10)).toBeGreaterThan(0.9)
    expect(quakeAt(BURN_TO)).toBe(0)
    for (let t = 0; t < EMBER_MS; t += 37) expect(quakeAt(t)).toBeLessThanOrEqual(1)
  })

  it('o impacto 2 treme o canvas e assenta', () => {
    expect(novaShakeAt(NOVA_AT - 1)).toBe(0)
    expect(novaShakeAt(NOVA_AT)).toBe(1)
    expect(novaShakeAt(NOVA_AT + 200)).toBeGreaterThan(0)
    expect(novaShakeAt(NOVA_AT + 420)).toBe(0)
  })

  it('cada passe do dragão só existe na sua janela', () => {
    expect(passAt(PASS_FAR[0] - 1, PASS_FAR)).toBe(-1)
    expect(passAt(PASS_FAR[0], PASS_FAR)).toBe(0)
    expect(passAt(PASS_FAR[1], PASS_FAR)).toBe(1)
    expect(passAt(PASS_DIVE[1] + 1, PASS_DIVE)).toBe(-1)
    expect(passAt((PASS_FRONT[0] + PASS_FRONT[1]) / 2, PASS_FRONT)).toBeCloseTo(0.5, 5)
  })

  it('a boca abre, o sopro cobre a tela no impacto e baixa até o papel acabar', () => {
    expect(mouthAt(MOUTH[0])).toBe(0)
    expect(mouthAt(MOUTH[1])).toBe(1)
    expect(breathAt(BREATH_FROM - 1)).toBe(0)
    expect(breathAt(EMBER_IMPACT_MS)).toBe(1)
    expect(breathAt(2800)).toBeGreaterThan(0.3)
    expect(breathAt(BURN_TO)).toBeCloseTo(0, 5)
  })

  it('clarões: branco por menos de 2 quadros e somem', () => {
    expect(flashAt(EMBER_IMPACT_MS - 1, EMBER_IMPACT_MS)).toBe(0)
    expect(flashAt(EMBER_IMPACT_MS + 20, EMBER_IMPACT_MS)).toBe(1)
    expect(flashAt(EMBER_IMPACT_MS + 90, EMBER_IMPACT_MS)).toBeLessThan(0.5)
    expect(flashAt(EMBER_IMPACT_MS + 200, EMBER_IMPACT_MS)).toBe(0)
    expect(boltAt(899, 900)).toBe(0)
    expect(boltAt(920, 900)).toBe(1)
    expect(boltAt(1300, 900)).toBe(0)
  })

  it('erupção, lava e coluna', () => {
    expect(eruptAt(ERUPT_AT)).toBe(0)
    expect(eruptAt(ERUPT_AT + 260)).toBe(1)
    expect(columnAt(0)).toBe(0)
    expect(columnAt(1200)).toBe(1)
    expect(columnAt(2700)).toBe(0)
    expect(lavaAt(0)).toBe(0)
    expect(lavaAt(700)).toBeGreaterThan(0.5)
    expect(lavaAt(1000)).toBe(1)
    expect(worldAt(0)).toBe(0)
    expect(worldAt(1000)).toBe(1)
    expect(worldAt(BURN_TO)).toBe(0)
  })

  it('buracos do papel, metal no molde e esfriamento', () => {
    expect(holeAt(100, 200, 300)).toBe(0)
    expect(holeAt(500, 200, 300)).toBe(1)
    expect(holeAt(350, 200, 300)).toBeLessThan(0.5)
    expect(pourAt(POUR[0])).toBe(0)
    expect(pourAt(EMBER_TITLE_MS)).toBe(1)
    expect(coolAt(EMBER_TITLE_MS)).toBe(0)
    expect(coolAt(COOL[1])).toBe(1)
  })

  it('enrosco, fênix, pulso e fim', () => {
    expect(coilAt(COIL[0])).toBe(0)
    expect(coilAt(NOVA_AT)).toBe(1)
    expect(phoenixAt(NOVA_AT - 1)).toBe(0)
    expect(phoenixAt(NOVA_AT + 200)).toBe(1)
    expect(phoenixAt(EMBER_MS)).toBe(0)
    expect(pulseAt(ASH_FROM - 1)).toBe(0)
    expect(pulseAt(ASH_FROM + 260)).toBeCloseTo(1, 5)
    expect(fadeAt(0)).toBe(1)
    expect(fadeAt(EMBER_MS)).toBe(0)
    expect(fadeAt(EMBER_MS * 0.95)).toBeLessThan(1)
  })

  it('a divisão das partículas fecha com o orçamento', () => {
    for (const b of [0, 1, 7, 40, 64, 80, 120, 64.7]) {
      const c = emberCounts(b)
      expect(c.embers + c.bombs + c.sparks + c.meteors, String(b)).toBe(Math.floor(b))
      expect(c.meteors).toBeLessThanOrEqual(8)
      expect(Math.min(c.embers, c.bombs, c.sparks, c.meteors)).toBeGreaterThanOrEqual(0)
    }
    expect(emberCounts(-3).embers).toBe(0)
  })
})
