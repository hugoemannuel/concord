import { easeIn, easeInOut, easeOut, easeOutBack, prog, window4 } from './sceneKit'

/**
 * Ritmo da cena do marco 90, "Gênese" (ms). Sem canvas, para as peças da cena
 * e os testes:
 *
 * 1. o nada (0–600): preto absoluto, um ponto dourado pulsa cada vez mais forte
 *    e implode;
 * 2. Big Bang (600, impacto 1, tremor do overlay): a frente de luz varre a tela
 *    e atrás dela o universo se enche de nebulosas;
 * 3. galáxias (850–2150): a matéria gira e condensa em espirais em camadas; a
 *    câmera mergulha no braço da maior;
 * 4. o céu dos marcos (1950–3400): as cinco constelações dos marcos anteriores
 *    se desenham; impacto 2 (3150): pulsam juntas e se viram para o centro;
 * 5. eclipse (3250–4350): planetas se alinham, totalidade no impacto 3 (3800):
 *    a coroa salta e o anel de diamante estoura;
 * 6. o cometa (4000–5250) escreve o número, estrela por estrela;
 * 7. supernovas em cadeia (5080–5500) até o clarão do impacto 4, e a aurora;
 * 8. chuva de ouro (5600–fim) e tudo some.
 */

export const GENESIS_MS = 6400
/** Big Bang: o overlay treme aqui. */
export const BANG_MS = 600
/** O número começa a ser escrito e o título em DOM entra. */
export const GENESIS_TITLE_MS = 4250

export const VOID_PULSES = [110, 280, 430] as const
export const IMPLODE_FROM = 500
/** A frente da explosão passa dos cantos. */
export const FRONT_TO = 1250
export const GALAXY_FROM = 820
export const DIVE_TO = 2150
export const SKY_FROM = 1950
/** O fundo do voo cruza para o do céu enquanto a câmera atravessa o braço. */
export const SWAP_FROM = 1880
export const SWAP_TO = 2150
/** Quando cada constelação começa a acender (leviatã, colosso, dragão, diamante, anel). */
export const FIGURE_AT = [2000, 2170, 2340, 2510, 2680] as const
export const FIGURE_SPAN = 420
/** Impacto 2: as cinco pulsam e se viram para o centro. */
export const TURN_AT = 3150
export const ECLIPSE_FROM = 3250
/** Impacto 3: totalidade, a coroa salta. */
export const TOTALITY_MS = 3800
export const ECLIPSE_TO = 4350
export const COMET_FROM = 3950
export const WRITE_FROM = GENESIS_TITLE_MS
export const WRITE_TO = 5000
export const COMET_TO = 5250
export const NOVA_FROM = 5080
/** Impacto 4 (o maior): clarão geral depois da cadeia de supernovas. */
export const FLASH_MS = 5500
export const AURORA_FROM = 5420
export const RAIN_FROM = 5560
const FADE_FROM = 6000 / GENESIS_MS

/** Os impactos que tremem dentro do canvas (o 1 treme o overlay). */
export const CANVAS_IMPACTS = [
  { at: TURN_AT, amp: 7, ms: 380 },
  { at: TOTALITY_MS, amp: 10, ms: 460 },
  { at: FLASH_MS, amp: 18, ms: 620 }
] as const

export const fadeAt = (t: number, durationMs = GENESIS_MS): number =>
  1 - prog(t, durationMs * FADE_FROM, durationMs)

/** Brilho do ponto no nada: base que cresce e três pulsos, cada um mais forte. */
export function voidGlow(t: number): number {
  if (t < 0 || t >= BANG_MS) return 0
  let v = 0.25 + 0.35 * prog(t, 0, BANG_MS)
  for (let i = 0; i < VOID_PULSES.length; i++) {
    const lt = t - VOID_PULSES[i]
    if (lt >= 0) v += (0.45 + 0.35 * i) * Math.exp(-lt / 90) * Math.min(1, lt / 25)
  }
  return v
}

/** O ponto implode antes da explosão (1 → 0). */
export const voidSize = (t: number): number => 1 - easeIn(prog(t, IMPLODE_FROM, BANG_MS))

/** Raio da frente de luz em fração do alcance (0 → 1, rápida no começo). */
export const frontAt = (t: number): number =>
  t < BANG_MS ? 0 : easeOut(prog(t, BANG_MS, FRONT_TO)) ** 0.85

/** Clarão de um impacto: total por 2 quadros e some em `decay` ms. */
export function flashOf(t: number, at: number, decay = 160): number {
  const lt = t - at
  if (lt < 0) return 0
  if (lt < 32) return 1
  return (1 - prog(lt, 32, decay)) ** 2
}

/** Deslocamento do desenho nos impactos 2–4 (px, antes da escala `unit`). */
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
  return out
}

/** Avanço da câmera entre as galáxias (0 → 1). */
export const flightAt = (t: number): number => {
  const u = prog(t, GALAXY_FROM, DIVE_TO)
  return 0.45 * u + 0.55 * easeInOut(u)
}

/** As galáxias condensam: 1 = nuvem solta girando, 0 = espiral pronta. */
export const looseAt = (t: number): number => 1 - easeOut(prog(t, GALAXY_FROM, 1500))

/** Quanto o voo ainda aparece (some no céu parado). */
export const flightAlpha = (t: number): number => window4(t, GALAXY_FROM, 1000, 1900, 2150)

/** Força do céu parado (fundo das constelações). */
export const skyAt = (t: number): number => prog(t, SKY_FROM, 2250)

/** Progresso do desenho da constelação `i` (0 → 1). */
export const figureAt = (t: number, i: number): number =>
  prog(t, FIGURE_AT[i], FIGURE_AT[i] + FIGURE_SPAN)

/** Virada para o centro no impacto 2 (passa um pouco e assenta). */
export const turnAt = (t: number): number => easeOutBack(prog(t, TURN_AT - 60, TURN_AT + 380))

/** Pulso das cinco juntas no impacto 2. */
export const pulseAt = (t: number): number =>
  window4(t, TURN_AT - 70, TURN_AT, TURN_AT + 60, TURN_AT + 420)

/** Constelações ficam fracas enquanto o eclipse e o número tomam a cena. */
export const figuresDim = (t: number): number =>
  1 - 0.62 * prog(t, ECLIPSE_FROM, ECLIPSE_FROM + 400)

/**
 * Posição da lua no disco do sol: -1 (fora, à esquerda), 0 na totalidade
 * (segura um pouco) e +1 (fora, à direita).
 */
export function moonAt(t: number): number {
  if (t < TOTALITY_MS) return -1 + easeOut(prog(t, ECLIPSE_FROM, TOTALITY_MS))
  return easeIn(prog(t, TOTALITY_MS + 160, ECLIPSE_TO + 200))
}

/** O sol e os planetas aparecem e somem. */
export const eclipseAlpha = (t: number): number =>
  window4(t, ECLIPSE_FROM, ECLIPSE_FROM + 250, 4150, ECLIPSE_TO)

/** Coroa solar: cresce com a totalidade e salta no impacto 3. */
export const coronaAt = (t: number): number =>
  window4(t, TOTALITY_MS - 260, TOTALITY_MS, TOTALITY_MS + 200, ECLIPSE_TO)

/** Quanto do número já foi escrito pelo cometa (0 → 1). */
export const writeAt = (t: number): number =>
  easeInOut(prog(t, WRITE_FROM, WRITE_TO)) * 0.6 + prog(t, WRITE_FROM, WRITE_TO) * 0.4

/** Instantes das supernovas em cadeia: o intervalo encurta (a onda acelera). */
export function novaTimes(n: number): number[] {
  const out: number[] = []
  const span = FLASH_MS - 70 - NOVA_FROM
  for (let i = 0; i < n; i++) {
    const u = n <= 1 ? 0 : i / (n - 1)
    out.push(Math.round(NOVA_FROM + span * u ** 0.72))
  }
  return out
}

/** Aurora descendo do alto (0 → 1) e sumindo no fim. */
export const auroraAt = (t: number, durationMs = GENESIS_MS): number =>
  Math.min(easeOut(prog(t, AURORA_FROM, AURORA_FROM + 520)), fadeAt(t, durationMs))

/** Chuva de ouro: entra depois do clarão e some com a cena. */
export const rainAt = (t: number, durationMs = GENESIS_MS): number =>
  Math.min(prog(t, RAIN_FROM, RAIN_FROM + 300), fadeAt(t, durationMs))

/** Quantas partículas cada grupo usa (soma = orçamento). */
export function genesisCounts(budget: number): {
  sparks: number
  flyby: number
  dust: number
  nova: number
  rain: number
} {
  const b = Math.max(0, Math.floor(budget))
  const flyby = Math.floor(b * 0.34)
  const sparks = Math.floor(b * 0.16)
  const dust = Math.floor(b * 0.18)
  const nova = Math.floor(b * 0.14)
  return { flyby, sparks, dust, nova, rain: b - flyby - sparks - dust - nova }
}
