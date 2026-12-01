import { easeIn, easeInOut, easeOut, prog, window4 } from './sceneKit'

/**
 * Ritmo da cena do marco 50, "O coração do geodo" (ms). Sem canvas, para as
 * peças da cena e os testes:
 *
 * 1. rachadura (0–700): o chão escuro treme, fendas roxas correm pela tela,
 *    pedrinhas saltam e a luz violeta vaza de baixo;
 * 2. queda (600–1500): o chão cede em lajes, a câmera mergulha e cai pelo
 *    geodo: paredes de cristal em paralaxe, estalactites, uma lanterna caindo
 *    junto; pousa no fundo;
 * 3. erupção em cadeia (1400–2200): três levas de cristais explodem do chão e
 *    das paredes, cada uma maior e mais perto, com lascas e relâmpagos;
 * 4. o colosso (1440–2350): os olhos acendem no escuro enquanto os cristais
 *    brotam, o guardião ocupa a parede, recolhe o braço e soca a "tela" (impacto 1): a imagem racha como vidro e os
 *    cacos caem;
 * 5. o monólito (2440–3660): raios talham o número no monólito; ele detona, os
 *    estilhaços congelam no ar (o tempo para), giram devagar e se remontam no
 *    número de cristal com a coroa (impacto 2, tremor dentro do canvas);
 * 6. ressonância (3660–fim): varrida prismática, os cristais "cantam" em arcos
 *    abertos, poeira de cristal cai e tudo apaga.
 */

export const GEODE_MS = 4900
/** O soco do colosso na tela: a imagem racha (o overlay treme aqui). */
export const GEODE_IMPACT_MS = 2350
/** O número começa a ser talhado no monólito (a faixa entra junto). */
export const GEODE_TITLE_MS = 2650

/** Ato 1: o chão treme e as fendas correm. */
export const CRACK_FROM = 60
export const CRACK_TO = 560
/** O chão cede: as lajes se abrem para fora. */
export const COLLAPSE_FROM = 560
export const COLLAPSE_TO = 960
/** Clarão violeta que vem de baixo e esconde a troca de câmera. */
export const DIVE_FLASH = [840, 905, 925, 1010] as const

/** Ato 2: a câmera cai pelo geodo até pousar. */
export const FALL_FROM = 860
export const LAND_AT = 1440
/** Quanto a câmera desce (em alturas de tela) do começo da queda ao pouso. */
export const FALL_DEPTH = 5.2

/** Ato 3: as três levas da erupção (cada uma maior e mais perto). */
export const ERUPT_WAVES = [1420, 1590, 1770] as const
export const ERUPT_GROW = 190
export const ARCS_FROM = 1520
export const ARCS_TO = 2300

/** Ato 4: o colosso. Os olhos acendem no escuro enquanto os cristais brotam. */
export const COLOSSUS_FROM = 1440
export const EYES_AT = 1500
/** Antecipação: recolhe o braço, os ombros sobem, a luz junta no punho. */
export const PUNCH_FROM = 2040
/** O punho dispara na câmera. */
export const THRUST_AT = 2200

/** Vidro: as rachaduras correm e os cacos caem mostrando o monólito. */
export const GLASS_SPREAD = 110
export const GLASS_DROP_FROM = 2450
export const GLASS_DROP_TO = 2820
export const MONOLITH_FROM = 2440

/** Ato 5: raios talham o número, a detonação, o tempo congelado e a remontagem. */
export const CARVE_FROM = GEODE_TITLE_MS
export const CARVE_TO = 3040
export const DETONATE_AT = 3130
export const FREEZE_FROM = 3210
export const FREEZE_TO = 3460
/** Os estilhaços voltam e o número de cristal fecha: segundo impacto. */
export const REFORM_AT = 3660

/** Ato 6: ressonância. */
export const SWEEP_FROM = 3820
export const SWEEP_TO = 4200
export const SONG_FROM = 3720
const FADE_FROM = 0.86

export const fadeAt = (t: number, durationMs = GEODE_MS): number =>
  1 - prog(t, durationMs * FADE_FROM, durationMs)

/** Tremor do chão no ato 1 (0–1): cresce com as fendas e some na queda. */
export const tremorAt = (t: number): number =>
  window4(t, 0, CRACK_TO * 0.6, COLLAPSE_FROM + 120, COLLAPSE_TO)

/** Quanto de uma rede de fendas já correu (0–1), entre `from` e `to`. */
export const crackRun = (t: number, from = CRACK_FROM, to = CRACK_TO): number =>
  easeInOut(prog(t, from, to)) ** 0.8

/** Abertura das lajes do chão (0–1). */
export const collapseAt = (t: number): number => easeInOut(prog(t, COLLAPSE_FROM, COLLAPSE_TO))

/** Clarão da troca de câmera (0–1). */
export const diveFlash = (t: number): number => window4(t, ...DIVE_FLASH)

/**
 * Profundidade da câmera na queda (em alturas de tela): acelera, voa e freia
 * até pousar. Derivada contínua, sem tranco.
 */
export function fallDepth(t: number): number {
  return FALL_DEPTH * easeInOut(prog(t, FALL_FROM - 120, LAND_AT))
}

/** Velocidade da queda (0–1), para o borrão de movimento. */
export function fallSpeed(t: number): number {
  const u = prog(t, FALL_FROM - 120, LAND_AT)
  if (u <= 0 || u >= 1) return 0
  // Derivada de easeInOut normalizada (pico 1 no meio).
  return u < 0.5 ? 4 * u * u : 4 * (1 - u) * (1 - u)
}

/** Crescimento de um cristal da erupção que nasce em `at` (passa de 1 e assenta). */
export function eruptGrow(t: number, at: number): number {
  const u = prog(t, at, at + ERUPT_GROW)
  if (u <= 0) return 0
  if (u < 0.7) return 1.18 * easeOut(u / 0.7)
  return 1.18 - 0.18 * easeInOut((u - 0.7) / 0.3)
}

/** Avanço do soco (0–1): o punho vem da parede até cobrir a tela no impacto. */
export const punchAt = (t: number): number => easeIn(prog(t, THRUST_AT, GEODE_IMPACT_MS))

/** Branco por cima de tudo nos impactos (total por menos de 2 quadros). */
export function whiteOut(t: number, at: number, peak = 1): number {
  const lt = t - at
  if (lt < 0) return 0
  if (lt < 30) return peak
  return peak * 0.8 * (1 - prog(lt, 30, 160)) ** 2
}

/** Quanto as rachaduras do vidro já correram (0–1). */
export const glassRun = (t: number): number =>
  easeOut(prog(t, GEODE_IMPACT_MS, GEODE_IMPACT_MS + GLASS_SPREAD))

/** Queda dos cacos (0–1). */
export const glassDrop = (t: number): number => prog(t, GLASS_DROP_FROM, GLASS_DROP_TO)

/**
 * Tempo "de física" dos estilhaços do monólito: corre na explosão, para no
 * congelamento (o tempo para) e não passa disso depois.
 */
export function shardClock(t: number): number {
  if (t <= DETONATE_AT) return 0
  return Math.min(t, FREEZE_FROM) - DETONATE_AT
}

/** Congelamento (0–1): entra num quadro, segura e solta antes da remontagem. */
export const freezeAt = (t: number): number =>
  window4(t, FREEZE_FROM, FREEZE_FROM + 20, FREEZE_TO - 40, FREEZE_TO + 60)

/** Remontagem (0–1): os estilhaços voltam para o número. */
export const reformAt = (t: number): number => easeIn(prog(t, FREEZE_TO, REFORM_AT))

/**
 * Tremor dentro do canvas (px na escala `unit`): o chão no ato 1, o pouso e a
 * remontagem (o impacto 1 treme o overlay inteiro, fora daqui).
 */
export function canvasShake(t: number): number {
  const ground = tremorAt(t) * 5
  const land = kick(t, LAND_AT, 9, 260)
  // Cada leva da erupção dá um tranco maior que a anterior.
  const erupt = Math.max(kick(t, ERUPT_WAVES[0], 3, 160), kick(t, ERUPT_WAVES[1], 5, 180), kick(t, ERUPT_WAVES[2], 7, 200))
  const reform = kick(t, REFORM_AT, 16, 420)
  return Math.max(ground, land, erupt, reform)
}

/** Tranco que começa em `at` com força `amp` e some em `len` ms. */
function kick(t: number, at: number, amp: number, len: number): number {
  return t >= at ? amp * (1 - prog(t, at, at + len)) : 0
}

/** Deslocamento do tremor num eixo (determinístico, sem alocar). */
export function shakeOffset(t: number, axis: 0 | 1): number {
  const a = canvasShake(t)
  if (a <= 0) return 0
  return a * Math.sin(t * (axis ? 0.093 : 0.071) + axis * 1.7) * Math.cos(t * 0.031 + axis)
}

/** Quantas partículas cada grupo usa (soma = orçamento). */
export function geodeCounts(budget: number): {
  pebbles: number
  chips: number
  glass: number
  shards: number
  dust: number
} {
  const b = Math.max(0, Math.floor(budget))
  const glass = 2 * Math.floor((b * 0.3) / 2)
  const chips = Math.floor(b * 0.2)
  const shards = Math.floor(b * 0.2)
  const pebbles = Math.floor(b * 0.13)
  return { glass, chips, shards, pebbles, dust: b - glass - chips - shards - pebbles }
}
