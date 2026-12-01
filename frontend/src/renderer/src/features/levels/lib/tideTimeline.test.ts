import { describe, expect, it } from 'vitest'
import {
  BOLTS,
  CLEAR_TO,
  CRASH_FROM,
  CRASH_FULL,
  fadeAt,
  stormAt,
  tideCounts,
  TIDE_IMPACT_MS,
  TIDE_MS,
  TIDE_TITLE_MS,
  titlePop,
  WAVE_LAYERS
} from './tideTimeline'

describe('linha do tempo da maré de safira (marco 40)', () => {
  it('os atos vêm em ordem: presságio, onda, impacto, fundo do mar, calmaria', () => {
    for (const b of BOLTS) {
      expect(b).toBeGreaterThan(WAVE_LAYERS[0].from)
      expect(b).toBeLessThan(TIDE_IMPACT_MS)
    }
    expect(CRASH_FROM).toBeLessThan(TIDE_IMPACT_MS)
    expect(CRASH_FULL).toBeGreaterThanOrEqual(TIDE_IMPACT_MS)
    expect(CLEAR_TO).toBeGreaterThan(TIDE_TITLE_MS)
    expect(TIDE_TITLE_MS).toBeGreaterThan(TIDE_IMPACT_MS)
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
    expect(stormAt(TIDE_IMPACT_MS - 200)).toBe(1)
    expect(stormAt(CRASH_FULL + 1)).toBe(0)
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
    expect(fadeAt(3000)).toBe(1)
    expect(fadeAt(TIDE_MS - 300)).toBeLessThan(1)
    expect(fadeAt(TIDE_MS)).toBe(0)
    expect(fadeAt(TIDE_MS + 500)).toBe(0)
  })

  it('reparte o orçamento sem passar dele', () => {
    for (let budget = 0; budget <= 120; budget++) {
      const c = tideCounts(budget)
      const sum = c.fish + c.bubbles + c.splash + c.lens + c.drips
      expect(sum, String(budget)).toBe(budget)
      for (const v of Object.values(c)) expect(v).toBeGreaterThanOrEqual(0)
    }
    // No nível 40 (cerca de 56) o cardume é o maior grupo.
    const c = tideCounts(56)
    expect(c.fish).toBeGreaterThan(c.bubbles)
    expect(c.fish).toBeGreaterThanOrEqual(18)
    expect(c.lens).toBeLessThanOrEqual(6)
  })
})
