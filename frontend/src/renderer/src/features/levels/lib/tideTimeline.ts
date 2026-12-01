import { easeOut, prog, window4 } from './sceneKit'

/**
 * Ritmo da cena do marco 40, "Tsunami de safira" (ms). Sem canvas, para as
 * peças da cena e os testes:
 *
 * 1. presságio (0–900): a noite cai sobre o mar, chuva, relâmpagos longe;
 * 2. a onda (450–1480): três paredes de água sobem do horizonte, raios
 *    acendem a onda da frente e mostram o leviatã lá dentro;
 * 3. impacto (1500): a onda quebra sobre a tela, espuma, respingos;
 * 4. fundo do mar (1500–3000): raios de luz, cáusticas, cardume em volta do
 *    número de água, o leviatã passa atrás;
 * 5. calmaria (2900–fim): a superfície acalma, o brilho varre o número,
 *    anéis se abrem e tudo apaga.
 */

export const TIDE_MS = 4000
/** A onda quebra na tela: clarão, tremor. */
export const TIDE_IMPACT_MS = 1500
/** O número sai da espuma. */
export const TIDE_TITLE_MS = 1640

export const SHADE_IN = 320
/** Relâmpagos longe, só nas nuvens. */
export const FAR_FLASHES = [240, 620] as const
/** Raios bifurcados que acendem a onda. */
export const BOLTS = [1040, 1300] as const
/** A espuma desce da borda de cima até cobrir a tela. */
export const CRASH_FROM = 1400
export const CRASH_FULL = 1520
/** A espuma se desfaz e mostra o fundo do mar. */
export const CLEAR_TO = 1860
/** O fundo do mar só começa a ser desenhado quando a espuma já cobriu a tela. */
export const DEEP_FROM = 1515
/** O leviatã atravessa o fundo, atrás do número. */
export const LEVIATHAN_FROM = 1650
export const SWEEP_FROM = 2700
export const SWEEP_TO = 3150
export const CALM_FROM = 2900
const FADE_FROM = 0.84

/**
 * Camadas da onda, de trás para a frente: quando sobem e até que altura (fração
 * da tela, a partir do horizonte em 60%: a da frente passa do topo).
 */
export const WAVE_LAYERS = [
  { from: 420, to: 1250, peak: 0.34 },
  { from: 600, to: 1380, peak: 0.5 },
  { from: 760, to: 1470, peak: 0.68 }
] as const

export const fadeAt = (t: number, durationMs = TIDE_MS): number =>
  1 - prog(t, durationMs * FADE_FROM, durationMs)

/** Força do mar noturno (céu, nuvens, chuva, ondas): entra no começo e some na quebra. */
export const stormAt = (t: number): number => (t >= CRASH_FULL ? 0 : prog(t, 0, SHADE_IN))

/** Clarão de um relâmpago que começa em `at` (pisca duas vezes). */
export function flashAt(t: number, at: number): number {
  const lt = t - at
  if (lt < 0 || lt > 420) return 0
  return Math.max(window4(lt, 0, 20, 50, 110), 0.8 * window4(lt, 120, 140, 180, 420))
}

/**
 * O número como o título em DOM (keyframes level-ms-title): cresce de 0,4,
 * passa de 1 e volta; no fim sobe um pouco e some.
 */
export function titlePop(
  t: number,
  titleAt = TIDE_TITLE_MS,
  durationMs = TIDE_MS
): { alpha: number; scale: number; lift: number } {
  const u = prog(t, titleAt, durationMs)
  if (t < titleAt || u >= 1) return { alpha: 0, scale: 0.4, lift: 0 }
  if (u < 0.12) {
    const e = easeOut(u / 0.12)
    return { alpha: e, scale: 0.4 + 0.72 * e, lift: 0 }
  }
  if (u < 0.22) return { alpha: 1, scale: 1.12 - 0.12 * easeOut((u - 0.12) / 0.1), lift: 0 }
  const out = prog(u, 0.82, 1)
  return { alpha: 1 - out, scale: 1 + 0.06 * out, lift: 16 * out }
}

/** Quantas partículas cada grupo usa (soma = orçamento). */
export function tideCounts(budget: number): {
  fish: number
  bubbles: number
  splash: number
  lens: number
  drips: number
} {
  const b = Math.max(0, Math.floor(budget))
  const fish = Math.floor(b * 0.36)
  const splash = Math.floor(b * 0.18)
  const lens = Math.min(6, Math.floor(b * 0.1))
  const drips = Math.floor(b * 0.14)
  return { fish, splash, lens, drips, bubbles: b - fish - splash - lens - drips }
}
