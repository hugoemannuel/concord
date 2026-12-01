import { easeIn, easeInOut, easeOut, prog, window4 } from './sceneKit'

/**
 * Ritmo da cena do marco 70, "A catedral de luz" (ms). Sem canvas, para as
 * peças da cena e os testes:
 *
 * 1. o feixe (0–700): escuridão; um feixe branco finíssimo desce e acerta o
 *    diamante bruto no centro, que acende por dentro;
 * 2. refração (600–1500): o diamante parte a luz em lâminas de arco-íris que
 *    varrem a tela e se cruzam, com poeira brilhando; onde passam, deixam
 *    cortes de luz;
 * 3. impacto 1 (1500): os cortes fecham a malha e a tela se parte em facetas
 *    que voam, cada uma com um pedaço da cena, revelando o caleidoscópio;
 * 4. o túnel (1650–3050): voo pela nave de cristal, arcos passando, riscos
 *    de velocidade, a simetria girando e pulsando a cada arco;
 * 5. a lapidação (2750–3900): no fim do túnel, a pedra bruta; os feixes a
 *    cortam faceta por faceta e o último corte (impacto 2) revela o 70;
 * 6. convergência (3900–4500): os feixes convergem no número e ele explode
 *    numa supernova com aberração cromática (impacto 3);
 * 7. poeira de diamante (4450–fim): poeira caindo girando, cáusticas de
 *    arco-íris, o número cintila e tudo apaga.
 */

export const LUMEN_MS = 5500
/** A tela se parte em facetas: o overlay treme. */
export const LUMEN_IMPACT_MS = 1500

/** Ato 1. */
export const DARK_IN = 260
export const BEAM_FROM = 100
export const BEAM_HIT = 500
/** Ato 2: as lâminas saem do diamante e os cortes acendem até fechar a malha. */
export const REFRACT_FROM = 600
export const MESH_CLOSE = 1400
/** Ato 3: as facetas voam até aqui. */
export const FACETS_TO = 2300
/** Ato 4. */
export const TUNNEL_FROM = 1600
export const TUNNEL_TO = 3050
/** Quantos arcos passam pela câmera no voo. */
export const ARCHES_PASSED = 11
/** Ato 5: a pedra surge no fim do túnel e é cortada. */
export const STONE_FROM = 2700
export const STONE_NEAR = 3000
export const CUTS = [3040, 3180, 3320, 3480] as const
/** O último corte revela o número (impacto 2, tremor dentro do canvas). */
export const REVEAL_AT = CUTS[CUTS.length - 1]
export const LUMEN_TITLE_MS = REVEAL_AT
/** Ato 6. */
export const CONVERGE_FROM = 3900
/** Supernova (impacto 3, tremor dentro do canvas). */
export const NOVA_AT = 4350
/** Ato 7. */
export const DUST_FROM = 4400
const FADE_FROM = 0.86

/** Impactos que tremem dentro do canvas: instante e força. */
export const CANVAS_QUAKES = [
  { at: REVEAL_AT, amp: 1 },
  { at: NOVA_AT, amp: 1.5 }
] as const
const QUAKE_MS = 420

export const fadeAt = (t: number, durationMs = LUMEN_MS): number =>
  1 - prog(t, durationMs * FADE_FROM, durationMs)

/** O escuro por trás de tudo: cobre o app no começo e o devolve na poeira. */
export const backdropAt = (t: number): number =>
  Math.min(prog(t, 0, DARK_IN), 1 - 0.8 * easeInOut(prog(t, 4550, 5300)))

/** Ponta do feixe que desce (0 no topo, 1 no diamante). */
export const beamAt = (t: number): number => easeIn(prog(t, BEAM_FROM, BEAM_HIT))

/** O diamante aceso por dentro (0 → 1 depois do feixe). */
export const gemLitAt = (t: number): number => easeOut(prog(t, BEAM_HIT, BEAM_HIT + 280))

/** Clarão curto quando o feixe bate no diamante. */
export const hitFlashAt = (t: number): number =>
  window4(t, BEAM_HIT - 10, BEAM_HIT + 20, BEAM_HIT + 40, BEAM_HIT + 300)

/** Lâminas de arco-íris: entram com o refração e somem no impacto. */
export const bladesAt = (t: number): number =>
  t >= LUMEN_IMPACT_MS ? 0 : easeOut(prog(t, REFRACT_FROM, REFRACT_FROM + 250))

/** A malha toda acende de uma vez pouco antes de partir. */
export const meshGlowAt = (t: number): number => easeIn(prog(t, MESH_CLOSE, LUMEN_IMPACT_MS))

/** Branco no impacto 1: total por menos de 2 quadros e some rápido. */
export function whiteOut(t: number): number {
  const lt = t - LUMEN_IMPACT_MS
  if (lt < 0) return 0
  if (lt < 30) return 1
  return 0.85 * (1 - prog(lt, 30, 160)) ** 2
}

/** Quanto as facetas já voaram (0 → 1). */
export const facetsAt = (t: number): number => easeOut(prog(t, LUMEN_IMPACT_MS, FACETS_TO))

/** Caleidoscópio: aparece atrás das facetas, vira rosácea atrás da pedra e some na supernova. */
export function kaleidoAt(t: number): number {
  if (t < LUMEN_IMPACT_MS || t > NOVA_AT + 200) return 0
  const dim = 1 - 0.7 * easeInOut(prog(t, 2850, 3300))
  return dim * (1 - prog(t, NOVA_AT - 100, NOVA_AT + 200))
}

/** Quantos arcos a câmera já passou (acelera, voa e freia no fim do túnel). */
export const travelAt = (t: number): number =>
  easeInOut(prog(t, TUNNEL_FROM, TUNNEL_TO)) * ARCHES_PASSED

/** Velocidade do voo (0–1), para os riscos e o giro. */
export function speedAt(t: number): number {
  const u = prog(t, TUNNEL_FROM, TUNNEL_TO)
  if (u <= 0 || u >= 1) return 0
  // Derivada do easeInOut normalizada (pico 1 no meio).
  return u < 0.5 ? 4 * u * u : 4 * (1 - u) * (1 - u)
}

/** O túnel inteiro aparece e some (arcos e riscos). */
export const tunnelAt = (t: number): number =>
  window4(t, TUNNEL_FROM, TUNNEL_FROM + 200, TUNNEL_TO - 150, TUNNEL_TO + 80)

/** A pedra se aproxima do fim do túnel (escala 0 → 1). */
export const stoneAt = (t: number): number => easeOut(prog(t, STONE_FROM, STONE_NEAR))

/** Quanto um pedaço cortado em `cutAt` já voou (0 → 1). */
export const chunkGone = (t: number, cutAt: number): number => easeIn(prog(t, cutAt, cutAt + 520))

/** O laser de um corte: varre o contorno em 110 ms e apaga logo depois. */
export const laserAt = (t: number, cutAt: number): { run: number; alpha: number } => ({
  run: easeInOut(prog(t, cutAt - 110, cutAt)),
  alpha: window4(t, cutAt - 120, cutAt - 90, cutAt + 10, cutAt + 120)
})

/** Brilho do número: nasce no corte final, explode na supernova e cintila. */
export function numberGlowAt(t: number): number {
  const reveal = window4(t, REVEAL_AT - 20, REVEAL_AT + 30, REVEAL_AT + 80, REVEAL_AT + 600)
  return Math.max(0.6 * reveal, novaAt(t), 0.7 * convergeAt(t))
}

/** Os feixes que convergem no número (0 → 1 até a supernova). */
export const convergeAt = (t: number): number =>
  t > NOVA_AT ? 0 : easeIn(prog(t, CONVERGE_FROM, NOVA_AT))

/** Clarão da supernova. */
export function novaAt(t: number): number {
  const lt = t - NOVA_AT
  if (lt < 0) return 0
  if (lt < 40) return 1
  return (1 - prog(lt, 40, 480)) ** 2
}

/** Os arcos cromáticos se abrindo (0 → 1). */
export const arcsAt = (t: number): number => easeOut(prog(t, NOVA_AT, NOVA_AT + 1000))

/** Aberração cromática do número (px na unidade da cena). */
export const aberrationAt = (t: number): number =>
  22 * (1 - easeOut(prog(t, NOVA_AT, NOVA_AT + 700))) * (t >= NOVA_AT ? 1 : 0) +
  8 * window4(t, REVEAL_AT, REVEAL_AT + 20, REVEAL_AT + 60, REVEAL_AT + 300)

/** A poeira de diamante cai do clarão até o fim. */
export const dustAt = (t: number): number => prog(t, DUST_FROM, DUST_FROM + 300)

/** Tremor dentro do canvas nos impactos 2 e 3 (deslocamento em px na unidade 1). */
export function quakeX(t: number): number {
  let x = 0
  for (const q of CANVAS_QUAKES) {
    const lt = t - q.at
    if (lt >= 0 && lt < QUAKE_MS) x += q.amp * 9 * Math.sin(lt * 0.11) * (1 - lt / QUAKE_MS) ** 2
  }
  return x
}

export function quakeY(t: number): number {
  let y = 0
  for (const q of CANVAS_QUAKES) {
    const lt = t - q.at
    if (lt >= 0 && lt < QUAKE_MS) y += q.amp * 7 * Math.cos(lt * 0.083) * (1 - lt / QUAKE_MS) ** 2
  }
  return y
}

/**
 * O número entra pelo corte (sem pular de 0,4 como o título: ele já estava na
 * pedra), dá um soco no impacto 2 e, no fim, sobe e some com o título em DOM.
 */
export function numberPose(
  t: number,
  durationMs = LUMEN_MS
): { alpha: number; scale: number; lift: number } {
  if (t < CUTS[0] || t >= durationMs) return { alpha: 0, scale: 1, lift: 0 }
  const punch = window4(t, REVEAL_AT - 10, REVEAL_AT + 40, REVEAL_AT + 60, REVEAL_AT + 260)
  const out = prog(t, REVEAL_AT + (durationMs - REVEAL_AT) * 0.82, durationMs)
  return { alpha: 1 - out, scale: 1 + 0.07 * punch + 0.06 * out, lift: 16 * out }
}

/** Quantas partículas cada grupo usa (soma = orçamento). */
export function lumenCounts(budget: number): {
  motes: number
  sparks: number
  glints: number
  dust: number
} {
  const b = Math.max(0, Math.floor(budget))
  const motes = Math.floor(b * 0.18)
  const sparks = Math.floor(b * 0.28)
  const glints = Math.floor(b * 0.2)
  return { motes, sparks, glints, dust: b - motes - sparks - glints }
}
