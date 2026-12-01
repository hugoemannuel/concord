import { describe, expect, it } from 'vitest'
import {
  BOLTS,
  CALM_RINGS_FROM,
  burstAt,
  CALM_FROM,
  crownAt,
  CURTAIN_TO,
  EYE_AT,
  fadeAt,
  SHATTER_AT,
  SHATTER_RING,
  stormAt,
  SWEEP_FROM,
  SWEEP_TO,
  tideCounts,
  TIDE_IMPACT_MS,
  TIDE_MS,
  TIDE_TITLE_MS,
  TITLE_RING,
  titlePop,
  tubeOpen,
  TUBE_FROM,
  WAVE_LAYERS,
  whiteOut
} from './tideTimeline'

/** Um quadro a 60 Hz. */
const FRAME = 1000 / 60

describe('linha do tempo da maré de safira (marco 40)', () => {
  it('os atos vêm em ordem: presságio, onda, tubo, impacto, fundo, segundo clímax, calmaria', () => {
    for (const b of BOLTS) {
      expect(b).toBeGreaterThan(WAVE_LAYERS[0].from)
      expect(b).toBeLessThan(TUBE_FROM)
    }
    expect(TUBE_FROM).toBeLessThan(TIDE_IMPACT_MS)
    expect(TIDE_TITLE_MS).toBeGreaterThan(TIDE_IMPACT_MS)
    expect(CURTAIN_TO).toBeGreaterThan(TIDE_TITLE_MS)
    // O segundo clímax (olho, cardume, estilhaços) acontece entre 2200 e 2900.
    expect(EYE_AT).toBeGreaterThanOrEqual(2200)
    expect(SHATTER_AT).toBeGreaterThan(SWEEP_FROM)
    expect(SHATTER_AT).toBeLessThan(SWEEP_TO)
    expect(SWEEP_TO).toBeLessThanOrEqual(CALM_FROM)
    // Cada camada é mais alta que a de trás e a da frente passa do topo da
    // tela (o horizonte fica em 60% da altura) antes de quebrar.
    for (let i = 1; i < WAVE_LAYERS.length; i++) {
      expect(WAVE_LAYERS[i].peak).toBeGreaterThan(WAVE_LAYERS[i - 1].peak)
    }
    const front = WAVE_LAYERS[WAVE_LAYERS.length - 1]
    expect(0.6 - front.peak).toBeLessThan(0)
    expect(front.to).toBeLessThanOrEqual(TIDE_IMPACT_MS)
    // Mais espetáculo que o 30 (3400 ms), sem chegar no lendário (4500 ms).
    expect(TIDE_MS).toBeGreaterThan(3400)
    expect(TIDE_MS).toBeLessThan(4500)
  })

  it('a tempestade some quando a onda quebra', () => {
    expect(stormAt(0)).toBe(0)
    expect(stormAt(600)).toBe(1)
    expect(stormAt(TIDE_IMPACT_MS - 1)).toBe(1)
    expect(stormAt(TIDE_IMPACT_MS)).toBe(0)
  })

  it('a boca do tubo encolhe até fechar no impacto', () => {
    expect(tubeOpen(TUBE_FROM - 1)).toBe(1)
    let last = 1
    for (let t = TUBE_FROM; t <= TIDE_IMPACT_MS; t += 10) {
      const open = tubeOpen(t)
      expect(open).toBeLessThanOrEqual(last)
      last = open
    }
    expect(tubeOpen(TIDE_IMPACT_MS)).toBe(0)
  })

  it('branco total por no máximo 2 quadros, só no impacto', () => {
    let full = 0
    for (let t = 0; t < TIDE_MS; t += 1) if (whiteOut(t) >= 0.95) full++
    expect(full).toBeGreaterThan(0)
    expect(full).toBeLessThanOrEqual(2 * FRAME)
    expect(whiteOut(TIDE_IMPACT_MS - 1)).toBe(0)
    expect(whiteOut(TIDE_IMPACT_MS)).toBe(1)
    expect(whiteOut(TIDE_IMPACT_MS + 400)).toBe(0)
  })

  it('nunca dois anéis em volta do número ao mesmo tempo', () => {
    expect(TITLE_RING[0]).toBeGreaterThanOrEqual(TIDE_TITLE_MS)
    expect(TITLE_RING[1]).toBeLessThanOrEqual(SHATTER_RING[0])
    expect(SHATTER_RING[0]).toBe(SHATTER_AT)
    expect(SHATTER_RING[1]).toBeLessThanOrEqual(CALM_RINGS_FROM)
    expect(CALM_RINGS_FROM).toBeLessThan(TIDE_MS)
  })

  it('o cardume explode para fora e volta em coroa', () => {
    expect(burstAt(EYE_AT - 200)).toBe(0)
    expect(burstAt(EYE_AT + 60)).toBeGreaterThan(0.8)
    expect(burstAt(SWEEP_TO)).toBe(0)
    expect(crownAt(EYE_AT)).toBe(0)
    expect(crownAt(SWEEP_FROM + 100)).toBe(1)
  })

  it('o número entra como o título em DOM: legível logo depois de TITLE_AT', () => {
    expect(titlePop(TIDE_TITLE_MS - 1).alpha).toBe(0)
    expect(titlePop(TIDE_TITLE_MS + 200).alpha).toBeGreaterThan(0.6)
    const settled = titlePop(TIDE_TITLE_MS + 700)
    expect(settled.alpha).toBe(1)
    expect(settled.scale).toBeCloseTo(1, 2)
    expect(titlePop(TIDE_MS).alpha).toBe(0)
    // Cresce de pequeno, passa um pouco e volta (o "pop" do título).
    expect(titlePop(TIDE_TITLE_MS + 10).scale).toBeLessThan(0.6)
    let peak = 0
    for (let t = TIDE_TITLE_MS; t < TIDE_TITLE_MS + 700; t += 10) {
      peak = Math.max(peak, titlePop(t).scale)
    }
    expect(peak).toBeGreaterThan(1.05)
  })

  it('apaga no fim e nada sobra depois', () => {
    expect(fadeAt(0)).toBe(1)
    expect(fadeAt(3300)).toBe(1)
    expect(fadeAt(TIDE_MS - 300)).toBeLessThan(1)
    expect(fadeAt(TIDE_MS)).toBe(0)
    expect(fadeAt(TIDE_MS + 500)).toBe(0)
  })

  it('reparte o orçamento sem passar dele', () => {
    for (let budget = 0; budget <= 120; budget++) {
      const c = tideCounts(budget)
      const sum = c.fish + c.bubbles + c.splash + c.lens + c.drips + c.shards
      expect(sum, String(budget)).toBe(budget)
      for (const v of Object.values(c)) expect(v).toBeGreaterThanOrEqual(0)
    }
    // No nível 40 (cerca de 56) o cardume é o maior grupo e há estilhaços.
    const c = tideCounts(56)
    expect(c.fish).toBeGreaterThan(c.bubbles)
    expect(c.fish).toBeGreaterThanOrEqual(16)
    expect(c.shards).toBeGreaterThanOrEqual(8)
    expect(c.lens).toBeLessThanOrEqual(5)
  })
})
