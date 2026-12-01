import { easeIn, easeInOut, easeOut, prog, window4 } from './sceneKit'

/**
 * Ritmo da cena do marco 60, "A erupção do dragão" (ms). Sem canvas, para as
 * peças da cena e os testes:
 *
 * 1. tremor (0–700): paisagem vulcânica de noite, o chão treme e racha em
 *    rios de lava que correm para a câmera, brasas subindo;
 * 2. erupção (600–1500): o vulcão explode, coluna de fogo, bombas de lava em
 *    arco, raios dentro da nuvem de cinzas, onda de choque varrendo a planície;
 * 3. o dragão (1300–2650): sai da cratera e faz três passes: longe cruzando o
 *    céu, mergulhando com as asas cobrindo a tela, e de frente, abrindo a boca;
 * 4. sopro e impacto 1 (2480–3050): a parede de fogo vem na câmera e a imagem
 *    queima como papel, abrindo buracos de borda incandescente;
 * 5. a forja (2650–4000): metal branco derramado no molde vira o 60 e esfria
 *    do branco ao laranja e ao rubi facetado; meteoros ao fundo, ar tremendo;
 * 6. fênix e impacto 2 (3700–4500): o dragão se enrosca no número e detona
 *    numa nova em forma de fênix, com a onda de fogo em arcos;
 * 7. brasas (4400–fim): cinzas e brasas caem devagar, o número pulsa e some.
 */

export const EMBER_MS = 5100
/** A parede de fogo bate na câmera e a imagem começa a queimar. */
export const EMBER_IMPACT_MS = 2650
/** O molde acabou de encher: o número está inteiro. */
export const EMBER_TITLE_MS = 3150

export const SHADE_IN = 260
/** O vulcão explode. */
export const ERUPT_AT = 640
/** Raios dentro da nuvem de cinzas. */
export const BOLTS = [860, 1120, 1380, 1900] as const
/** A onda de choque sai do pé do vulcão e chega na câmera. */
export const SHOCK_FROM = 720
export const SHOCK_TO = 1260

/** Os três passes do dragão (de onde a onde, em ms). */
export const PASS_FAR = [1240, 1820] as const
export const PASS_DIVE = [1760, 2260] as const
export const PASS_FRONT = [2200, EMBER_IMPACT_MS] as const
export const MOUTH = [2380, 2520] as const
export const BREATH_FROM = 2470

/** O papel queima até aqui (depois disso só a forja). */
export const BURN_TO = 3080
/** O metal é derramado. */
export const POUR = [2760, EMBER_TITLE_MS] as const
/** Esfria: branco → laranja → rubi. */
export const COOL = [EMBER_TITLE_MS + 40, 3820] as const
/** O dragão se enrosca no número e detona (impacto 2, tremor no canvas). */
export const COIL = [3660, 4100] as const
export const NOVA_AT = 4100
export const ASH_FROM = 4300
const FADE_FROM = 0.87

export const fadeAt = (t: number, durationMs = EMBER_MS): number =>
  1 - prog(t, durationMs * FADE_FROM, durationMs)

/** Força da paisagem (céu, chão, vulcão): entra no começo e queima no impacto. */
export const worldAt = (t: number): number => (t >= BURN_TO ? 0 : prog(t, 0, SHADE_IN))

/** Quanto o vulcão já explodiu (0 → 1 rápido) e a força da coluna de fogo. */
export const eruptAt = (t: number): number => easeOut(prog(t, ERUPT_AT, ERUPT_AT + 260))
export const columnAt = (t: number): number => window4(t, ERUPT_AT - 40, ERUPT_AT + 160, 1700, 2600)

/** Lava correndo para a câmera: até onde o rio chegou (0 = pé do vulcão, 1 = câmera). */
export const lavaAt = (t: number): number => easeInOut(prog(t, 40, 950))

/**
 * Força do tremor de chão (0–1): o caos é contínuo, com picos na explosão,
 * na chegada da onda de choque, no mergulho do dragão e no rugido.
 */
export function quakeAt(t: number): number {
  if (t >= BURN_TO) return 0
  const base = 0.22 + 0.2 * prog(t, 0, 600)
  const erupt = 0.8 * window4(t, ERUPT_AT, ERUPT_AT + 40, ERUPT_AT + 120, ERUPT_AT + 600)
  const shock = 0.7 * window4(t, SHOCK_TO - 80, SHOCK_TO, SHOCK_TO + 60, SHOCK_TO + 420)
  const dive = 0.4 * window4(t, 1950, 2050, 2100, 2350)
  const roar = 0.9 * window4(t, MOUTH[0], MOUTH[1], EMBER_IMPACT_MS, EMBER_IMPACT_MS + 300)
  return Math.min(1, base + erupt + shock + dive + roar)
}

/** Tremor do impacto 2 (a nova), dentro do canvas. */
export const novaShakeAt = (t: number): number =>
  t < NOVA_AT ? 0 : (1 - prog(t, NOVA_AT, NOVA_AT + 420)) ** 2

/** Progresso de um passe do dragão (0–1; fora dele, -1). */
export function passAt(t: number, pass: readonly [number, number]): number {
  if (t < pass[0] || t > pass[1]) return -1
  return prog(t, pass[0], pass[1])
}

/** Quanto a boca da cabeça de frente está aberta. */
export const mouthAt = (t: number): number => easeOut(prog(t, MOUTH[0], MOUTH[1]))

/** A parede de fogo do sopro: cresce até cobrir a tela no impacto e baixa depois. */
export const breathAt = (t: number): number =>
  t < EMBER_IMPACT_MS
    ? easeIn(prog(t, BREATH_FROM, EMBER_IMPACT_MS))
    : 1 - 0.55 * easeOut(prog(t, EMBER_IMPACT_MS, EMBER_IMPACT_MS + 200)) - 0.45 * prog(t, 2900, BURN_TO)

/** Clarão do impacto: branco por menos de 2 quadros e some rápido. */
export function flashAt(t: number, at: number, len = 160): number {
  const lt = t - at
  if (lt < 0) return 0
  if (lt < 30) return 1
  return 0.85 * (1 - prog(lt, 30, len)) ** 2
}

/** Relâmpago que começa em `at` (pisca duas vezes). */
export function boltAt(t: number, at: number): number {
  const lt = t - at
  if (lt < 0 || lt > 360) return 0
  return Math.max(window4(lt, 0, 15, 45, 100), 0.7 * window4(lt, 120, 135, 170, 360))
}

/** Raio de um buraco do papel (0–1 do raio final) que começa a queimar em `from`. */
export const holeAt = (t: number, from: number, len: number): number =>
  prog(t, from, from + len) ** 1.7

/** Nível do metal no molde (0 vazio, 1 cheio). */
export const pourAt = (t: number): number => easeInOut(prog(t, POUR[0] + 120, POUR[1]))

/** Esfriando: 0 branco, 0,5 laranja, 1 rubi. */
export const coolAt = (t: number): number => easeInOut(prog(t, COOL[0], COOL[1]))

/** O corpo do dragão apertando em volta do número (0 → 1) e acendendo. */
export const coilAt = (t: number): number => easeInOut(prog(t, COIL[0], COIL[1]))

/** A fênix da nova: abre e some. */
export const phoenixAt = (t: number): number =>
  window4(t, NOVA_AT, NOVA_AT + 90, NOVA_AT + 300, NOVA_AT + 760)

/** Pulso do número na calmaria. */
export const pulseAt = (t: number): number =>
  t < ASH_FROM ? 0 : 0.5 + 0.5 * Math.sin(((t - ASH_FROM) / 520) * Math.PI * 2 - Math.PI / 2)

/** Quantas partículas cada grupo usa (soma = orçamento). */
export function emberCounts(budget: number): {
  embers: number
  bombs: number
  sparks: number
  meteors: number
} {
  const b = Math.max(0, Math.floor(budget))
  const bombs = Math.floor(b * 0.16)
  const meteors = Math.min(8, Math.floor(b * 0.1))
  const sparks = Math.floor(b * 0.34)
  return { bombs, meteors, sparks, embers: b - bombs - meteors - sparks }
}
