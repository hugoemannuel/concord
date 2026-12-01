import { easeIn, easeInOut, easeOut, prog, window4 } from './sceneKit'

/**
 * Ritmo da cena do marco 40, "Tsunami de safira" (ms). Sem canvas, para as
 * peças da cena e os testes:
 *
 * 1. presságio (0–900): a noite cai, nuvens acesas por dentro, o mar recua
 *    e deixa a areia molhada brilhando, vento, o farol varrendo o mar;
 * 2. a onda (420–1380): três paredes de água sobem do horizonte; a da frente
 *    quebra (lábio e começo de tubo), levanta um veleiro, e os raios mostram
 *    o leviatã dentro dela;
 * 3. tubo e impacto (1330–1500): a crista dobra por cima da câmera, a boca do
 *    tubo fecha, branco total por 2 quadros, explosão, anel de choque;
 * 4. fundo do mar (1500–2900): cortina de bolhas subindo, raios de luz,
 *    cáusticas, o número de água; segundo clímax: o olho do leviatã passa
 *    atrás do número, o cardume explode e volta em coroa, a varrida de brilho
 *    estilhaça safiras com outro anel;
 * 5. calmaria (3000–fim): a superfície acalma, anéis se abrem, tudo apaga.
 */

export const TIDE_MS = 4300
/** A onda fecha sobre a câmera: branco, tremor. */
export const TIDE_IMPACT_MS = 1500
/** O número sai da água. */
export const TIDE_TITLE_MS = 1660

export const SHADE_IN = 320
/** Relâmpagos longe, só nas nuvens. */
export const FAR_FLASHES = [240, 620] as const
/** Raios bifurcados que acendem a onda. */
export const BOLTS = [1000, 1260] as const
/** A crista dobra por cima: a boca do tubo começa a fechar. */
export const TUBE_FROM = 1330
/** Branco total (menos de 2 quadros a 60 Hz). */
const WHITE_MS = 30
/** A cortina de bolhas da passagem para o fundo some até aqui. */
export const CURTAIN_TO = 2150
/** O leviatã entra no fundo e o olho dele passa atrás do número. */
export const LEVIATHAN_FROM = 1600
export const EYE_AT = 2250
export const SWEEP_FROM = 2650
export const SWEEP_TO = 3000
/** O número solta os estilhaços de safira (no meio da varrida). */
export const SHATTER_AT = 2800
export const CALM_FROM = 3000
/** Arcos em volta do número: na entrada do título e no estilhaço, nunca juntos. */
export const TITLE_RING = [1700, 2350] as const
export const SHATTER_RING = [SHATTER_AT, SHATTER_AT + 600] as const
/** Ondinhas na água embaixo do número, só depois do estilhaço. */
export const CALM_RINGS_FROM = 3420
const FADE_FROM = 0.84

/**
 * Camadas da onda, de trás para a frente: quando sobem e até que altura (fração
 * da tela, a partir do horizonte em 60%: a da frente passa do topo).
 */
export const WAVE_LAYERS = [
  { from: 420, to: 1250, peak: 0.34 },
  { from: 600, to: 1350, peak: 0.5 },
  { from: 760, to: 1380, peak: 0.7 }
] as const

export const fadeAt = (t: number, durationMs = TIDE_MS): number =>
  1 - prog(t, durationMs * FADE_FROM, durationMs)

/** Força do mar noturno (céu, nuvens, chuva, ondas): entra no começo e some no impacto. */
export const stormAt = (t: number): number => (t >= TIDE_IMPACT_MS ? 0 : prog(t, 0, SHADE_IN))

/** Quanto a boca do tubo ainda está aberta (1 → 0 no impacto). */
export const tubeOpen = (t: number): number => 1 - easeIn(prog(t, TUBE_FROM, TIDE_IMPACT_MS))

/** Branco por cima de tudo: total por menos de 2 quadros e some rápido. */
export function whiteOut(t: number): number {
  const lt = t - TIDE_IMPACT_MS
  if (lt < 0) return 0
  if (lt < WHITE_MS) return 1
  return 0.8 * (1 - prog(lt, WHITE_MS, 110)) ** 2
}

/** O cardume explode para fora quando o olho passa. */
export const burstAt = (t: number): number =>
  window4(t, EYE_AT - 60, EYE_AT + 40, EYE_AT + 160, EYE_AT + 450)

/** Depois da explosão os peixes se arrumam em coroa em volta do número (0 → 1). */
export const crownAt = (t: number): number => easeInOut(prog(t, EYE_AT + 120, EYE_AT + 500))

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
  shards: number
} {
  const b = Math.max(0, Math.floor(budget))
  const fish = Math.floor(b * 0.32)
  const splash = Math.floor(b * 0.16)
  const shards = Math.floor(b * 0.16)
  const lens = Math.min(5, Math.floor(b * 0.08))
  const drips = Math.floor(b * 0.1)
  return { fish, splash, shards, lens, drips, bubbles: b - fish - splash - shards - lens - drips }
}
