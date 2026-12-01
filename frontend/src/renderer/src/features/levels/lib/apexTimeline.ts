import { easeIn, easeInOut, easeOut, prog, window4 } from './sceneKit'

/**
 * Ritmo da cena do marco 100, "A coroação" (ms). Sem canvas, para as peças da
 * cena e os testes:
 *
 * 1. o chamado (0–900): a tela escurece e nove selos acendem em círculo, um
 *    por marco, cada pulso maior; o anel se fecha num portal (impacto 1, 900);
 * 2. a travessia (900–3600): a câmera atravessa nove mundos em sequência, um
 *    portal para cada, cada passagem mais curta e com clarão maior;
 * 3. a convergência (3600–4700): a câmera recua, os nove mundos viram portais
 *    em volta do centro e as essências deles espiralam até um núcleo; a tela
 *    treme sem parar, racha, parte em facetas e queima nas bordas;
 * 4. o silêncio (4700–5000): tudo colapsa num ponto dourado (impacto 2), um
 *    batimento, quase preto;
 * 5. a coroação (5000, impacto do overlay): supernova de arco-íris, a coroa de
 *    luz desce e crava (impacto 3, 5450), as letras de LENDÁRIO batem uma a
 *    uma (impactos pequenos), as asas abrem, aurora e fogos nas nove cores;
 * 6. o trono (6300–7400): os nove mundos orbitam a coroa (impacto 4), feixes,
 *    chuva de ouro e uma varrida de arco-íris no título;
 * 7. final (7400–8000): assenta, cintila e some.
 */

export const APEX_MS = 8000
/** O selo do primeiro marco acende aqui; um a cada SEAL_STEP. */
export const SEAL_AT = [100, 180, 260, 340, 420, 500, 580, 660, 740] as const
export const SEAL_SPAN = 200
/** O anel de selos se fecha no primeiro portal. */
export const OPEN_FROM = 780
/** O primeiro mundo cobre a tela (impacto 1). */
export const WORLD_FROM = 900
export const WORLD_TO = 3600
/** Cada passagem dura K vezes a anterior (a viagem acelera). */
const SPAN_K = 0.88
const SPAN_BASE = ((WORLD_TO - WORLD_FROM) * (1 - SPAN_K)) / (1 - SPAN_K ** 9)

export const worldSpan = (i: number): number => SPAN_BASE * SPAN_K ** i

/** Quando cada mundo passa a cobrir a tela inteira. */
export const WORLD_AT: readonly number[] = Array.from({ length: 9 }, (_, i) =>
  Math.round(WORLD_FROM + (SPAN_BASE * (1 - SPAN_K ** i)) / (1 - SPAN_K))
)

export const PULL_TO = 3800
export const STREAM_FROM = 3760
export const STREAM_TO = 4640
export const CRACK_FROM = 4020
export const FACET_FROM = 4180
export const BURN_FROM = 4280
/** Tudo colapsa num ponto (impacto 2). */
export const COLLAPSE_MS = 4700
export const COLLAPSE_TO = 4790
export const HEARTBEAT_MS = 4870
/** A supernova de arco-íris: o overlay treme aqui (o maior impacto da série). */
export const CORONATION_MS = 5000
export const CROWN_FROM = 5060
/** A coroa crava em cima da palavra (impacto 3). */
export const CROWN_LAND_MS = 5450
/** Cada letra começa a cair aqui e bate LETTER_FALL ms depois. */
export const LETTER_AT = [5500, 5585, 5670, 5755, 5840, 5925, 6010, 6095] as const
export const LETTER_FALL = 100
export const WINGS_FROM = 5150
export const WINGS_TO = 5900
export const AURORA_FROM = 5250
export const FIREWORKS_FROM = 5250
export const FIREWORKS_TO = 7350
/** A faixa em DOM entra depois da última letra. */
export const APEX_TITLE_MS = 6260
/** Os mundos viram esferas em órbita (impacto 4). */
export const THRONE_MS = 6300
export const SWEEP_FROM = 6750
export const SWEEP_TO = 7300
const FADE_FROM = 7400 / APEX_MS

/** Os impactos que tremem dentro do canvas (a coroação treme o overlay). */
export const CANVAS_IMPACTS: readonly { at: number; amp: number; ms: number }[] = [
  { at: WORLD_FROM, amp: 7, ms: 360 },
  { at: COLLAPSE_MS, amp: 10, ms: 300 },
  { at: CORONATION_MS, amp: 12, ms: 520 },
  { at: CROWN_LAND_MS, amp: 18, ms: 620 },
  ...LETTER_AT.map((at) => ({ at: at + LETTER_FALL, amp: 4.5, ms: 170 })),
  { at: THRONE_MS, amp: 7, ms: 420 }
]

export const fadeAt = (t: number, durationMs = APEX_MS): number =>
  1 - prog(t, durationMs * FADE_FROM, durationMs)

/** Clarão de um impacto: total por 2 quadros e some em `decay` ms. */
export function flashOf(t: number, at: number, decay = 160): number {
  const lt = t - at
  if (lt < 0) return 0
  if (lt < 32) return 1
  return (1 - prog(lt, 32, decay)) ** 2
}

/** Selo `i` acendendo (0 → 1). */
export const sealAt = (t: number, i: number): number =>
  easeOut(prog(t, SEAL_AT[i], SEAL_AT[i] + SEAL_SPAN))

/**
 * Profundidade da câmera na travessia: -1 antes do primeiro portal, i no
 * instante em que o mundo i cobre a tela, 9 no fim (o último mundo inteiro).
 */
export function depthAt(t: number): number {
  if (t < WORLD_FROM) return -1 + prog(t, OPEN_FROM, WORLD_FROM)
  for (let i = 8; i >= 0; i--) {
    if (t >= WORLD_AT[i]) return Math.min(9, i + (t - WORLD_AT[i]) / worldSpan(i))
  }
  return 9
}

/** Raio do portal do próximo mundo (fração do alcance) pelo avanço `u` da passagem. */
export const portalRadius = (u: number): number => (u >= 1 ? 1 : Math.exp(4.2 * (u - 1)))

/** Clarão de cada passagem, maior a cada mundo. */
export function passFlash(t: number): number {
  let v = 0
  for (let i = 0; i < 9; i++) v += (0.3 + 0.08 * i) * flashOf(t, WORLD_AT[i], 110)
  return v
}

/** Recuo da câmera no fim da travessia (0 → 1): os mundos viram portais em volta. */
export const pullAt = (t: number): number => easeInOut(prog(t, WORLD_TO, PULL_TO))

/** Quanto do caminho até o núcleo a essência já fez (0 → 1). */
export const streamAt = (t: number, i: number): number =>
  easeIn(prog(t, STREAM_FROM + i * 40, STREAM_TO - (8 - i) * 18))

/** Os portais giram e se fecham no centro (1 = no lugar, 0 = no núcleo). */
export const ringAt = (t: number): number => 1 - easeIn(prog(t, 4150, COLLAPSE_MS))

/** Tremor contínuo da convergência (0 → 1). */
export const rumbleAt = (t: number): number => window4(t, 3800, 4650, COLLAPSE_MS, COLLAPSE_MS + 1)

/** A tela cedendo: vidro, facetas e queima (0 → 1), somem no colapso. */
export const crackAt = (t: number): number =>
  Math.min(easeOut(prog(t, CRACK_FROM, 4560)), collapseAt(t))
export const facetAt = (t: number): number =>
  Math.min(easeIn(prog(t, FACET_FROM, COLLAPSE_MS)), collapseAt(t))
export const burnAt = (t: number): number =>
  Math.min(prog(t, BURN_FROM, COLLAPSE_MS) ** 1.3, collapseAt(t))

/** Tudo some para o ponto dourado (1 → 0). */
export const collapseAt = (t: number): number => 1 - easeIn(prog(t, COLLAPSE_MS, COLLAPSE_TO))

/** O ponto dourado no silêncio: aparece no colapso, bate uma vez e implode. */
export function pointAt(t: number): number {
  if (t < COLLAPSE_MS || t >= CORONATION_MS) return 0
  const beat = Math.exp(-Math.abs(t - HEARTBEAT_MS) / 28)
  return 0.35 * prog(t, COLLAPSE_MS, COLLAPSE_TO) + 0.9 * beat - 0.3 * prog(t, 4950, CORONATION_MS)
}

/** A coroa descendo (0 no alto, 1 assentada), com um quique curto. */
export function crownAt(t: number): number {
  const u = prog(t, CROWN_FROM, CROWN_LAND_MS)
  if (u < 1) return easeIn(u)
  const lt = t - CROWN_LAND_MS
  return 1 - 0.035 * Math.exp(-lt / 90) * Math.sin(lt / 30)
}

/** Letra `i` caindo (0 → 1, batendo no 1). */
export const letterAt = (t: number, i: number): number =>
  easeIn(prog(t, LETTER_AT[i], LETTER_AT[i] + LETTER_FALL))

/** As asas abrindo (0 → 1). */
export const wingsAt = (t: number): number => easeOut(prog(t, WINGS_FROM, WINGS_TO))

/** Órbita dos mundos em volta da coroa (0 → 1 ao aparecer). */
export const throneAt = (t: number): number => easeOut(prog(t, THRONE_MS - 80, THRONE_MS + 520))

/** Deslocamento do desenho nos impactos do canvas e no tremor da convergência (px antes de `unit`). */
export function quake(t: number, out: { x: number; y: number }): { x: number; y: number } {
  out.x = 0
  out.y = 0
  for (const q of CANVAS_IMPACTS) {
    const lt = t - q.at
    if (lt < 0 || lt > q.ms) continue
    const k = q.amp * (1 - lt / q.ms) ** 2
    out.x += k * Math.sin(lt * 0.11 + q.at)
    out.y += k * 0.7 * Math.cos(lt * 0.083 + q.at * 0.5)
  }
  const rumble = rumbleAt(t) * 5
  if (rumble > 0) {
    out.x += rumble * Math.sin(t * 0.21) * Math.cos(t * 0.037)
    out.y += rumble * Math.cos(t * 0.17 + 1)
  }
  return out
}

/** Quantas partículas cada grupo usa (soma = orçamento). */
export function apexCounts(budget: number): {
  coins: number
  motes: number
  sparks: number
  rain: number
  chips: number
} {
  const b = Math.max(0, Math.floor(budget))
  const coins = Math.floor(b * 0.15)
  const motes = Math.floor(b * 0.2)
  const sparks = Math.floor(b * 0.3)
  const rain = Math.floor(b * 0.2)
  return { coins, motes, sparks, rain, chips: b - coins - motes - sparks - rain }
}
