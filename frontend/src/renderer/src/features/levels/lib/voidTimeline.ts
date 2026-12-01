import { easeIn, easeInOut, easeOut, prog, window4 } from './sceneKit'

/**
 * Ritmo da cena do marco 80, "Horizonte de eventos" (ms). Sem canvas, para as
 * peças da cena e os testes:
 *
 * 1. deriva (0–800): espaço fundo, estrelas calmas, a malha do espaço-tempo
 *    quase invisível, um planeta com lua na frente; as estrelas começam a ser
 *    arrastadas para um ponto;
 * 2. formação (700–1800): o buraco negro nasce, a malha afunda num funil, o
 *    disco acende girando, os jatos sobem e descem, o anel de Einstein fecha
 *    em volta da sombra e o planeta e a lua viram fios que espiralam para dentro;
 * 3. a queda (1700–2500): a câmera é puxada para o centro, tudo estica e
 *    desvia para o vermelho, e a imagem fecha numa linha (como uma TV velha);
 * 4. horizonte (2500, o impacto do overlay) e silêncio: tela preta e um único
 *    traço branco que treme e afina até virar um ponto;
 * 5. buraco de minhoca (2800–3900): o ponto estoura num túnel de luz dobrada,
 *    com a malha girando em volta e as cores se invertendo em pulsos;
 * 6. buraco branco (3900, segundo impacto, no canvas): tudo é cuspido de
 *    volta e a matéria entra em órbita até virar o 80 de obsidiana;
 * 7. quasar (4550, terceiro impacto, o maior): o buraco colapsa atrás do
 *    número e dispara o feixe pelo centro do 80; a malha estala em ondas;
 * 8. poeira de estrelas (5200–fim): a malha acalma e a cena some.
 */

export const VOID_MS = 5900
/** Cruza o horizonte de eventos: tudo apaga (o overlay treme aqui). */
export const VOID_IMPACT_MS = 2500
/** O 80 se junta (o título em DOM entra junto). */
export const VOID_TITLE_MS = 4050

export const SHADE_IN = 300
export const PULL_FROM = 450
export const FORM_FROM = 700
export const FORM_TO = 1800
export const DISK_FROM = 900
export const JETS_FROM = 1250
export const RING_FROM = 1050
export const SPAG_FROM = 1100
export const SPAG_TO = 2350
export const FALL_FROM = 1700
/** A imagem fecha numa linha antes do preto. */
export const CRT_FROM = 2430
/** A linha vira ponto e o ponto segura até aqui. */
export const LINE_TO = 2740
export const TUNNEL_FROM = 2800
/** Pulsos de cor invertida dentro do túnel. */
export const INVERT_BEATS = [3040, 3330, 3640] as const
/** Buraco branco: segundo impacto (tremor dentro do canvas). */
export const WHITE_HOLE_MS = 3900
/** O buraco negro de trás encolhe até o colapso. */
export const COLLAPSE_FROM = 4280
/** Quasar: terceiro impacto, o maior. */
export const QUASAR_MS = 4550
export const BEAM_TO = 5300
export const DUST_FROM = 5150
/** A cena some junto com o título em DOM (82% do tempo dele). */
export const FADE_FROM = Math.round(VOID_TITLE_MS + 0.82 * (VOID_MS - VOID_TITLE_MS))

export const fadeAt = (t: number, durationMs = VOID_MS): number =>
  Math.min(prog(t, 0, SHADE_IN), 1 - prog(t, FADE_FROM, durationMs))

/** Quanto o espaço é arrastado para o ponto (0 → 1, acelerando). */
export const pullAt = (t: number): number => easeIn(prog(t, PULL_FROM, FALL_FROM + 300))

/** Tamanho do buraco (0 → 1): nasce de um ponto. */
export const formAt = (t: number): number => easeOut(prog(t, FORM_FROM, FORM_TO))

/** Força do disco de acreção. */
export const diskAt = (t: number): number => easeOut(prog(t, DISK_FROM, DISK_FROM + 600))

/** Jatos relativísticos. */
export const jetsAt = (t: number): number => easeOut(prog(t, JETS_FROM, JETS_FROM + 350))

/** Planeta e lua viram fios (0 → 1). */
export const spagAt = (t: number): number => prog(t, SPAG_FROM, SPAG_TO)

/** A queda: 0 → 1 entre o começo da queda e o horizonte. */
export const fallAt = (t: number): number => prog(t, FALL_FROM, VOID_IMPACT_MS)

/** Zoom da câmera puxada para o centro (1 → 22, exponencial). */
export const zoomAt = (t: number): number => Math.exp(Math.log(22) * easeIn(fallAt(t)))

/** Desvio para o vermelho na queda. */
export const redshiftAt = (t: number): number => easeInOut(prog(t, FALL_FROM + 150, CRT_FROM))

/** A imagem achata numa linha (1 → quase 0) logo antes do horizonte. */
export const crtAt = (t: number): number =>
  Math.max(0.006, (1 - prog(t, CRT_FROM, VOID_IMPACT_MS)) ** 2)

/**
 * O traço do silêncio: meia largura (fração da tela), espessura (px de
 * unidade) e tremor. Encolhe até virar um ponto e o ponto segura.
 */
export function lineAt(t: number): { half: number; thick: number; jitter: number } {
  if (t < VOID_IMPACT_MS || t >= TUNNEL_FROM) return { half: 0, thick: 0, jitter: 0 }
  const u = easeInOut(prog(t, VOID_IMPACT_MS + 40, LINE_TO))
  return {
    half: 0.5 * (1 - u),
    thick: 3.2 - 2 * u,
    jitter: 1 - prog(t, LINE_TO - 80, LINE_TO)
  }
}

/** O ponto estoura no túnel (clarão curto). */
export const pointBurstAt = (t: number): number =>
  window4(t, TUNNEL_FROM - 20, TUNNEL_FROM + 20, TUNNEL_FROM + 60, TUNNEL_FROM + 380)

/** Viagem no túnel: 0 → 1, com a velocidade crescendo até a saída. */
export const tunnelAt = (t: number): number => prog(t, TUNNEL_FROM, WHITE_HOLE_MS)

/** Pulsos de cor invertida (0–1). */
export function invertAt(t: number): number {
  let v = 0
  for (const b of INVERT_BEATS) v = Math.max(v, window4(t, b, b + 10, b + 150, b + 230))
  return v
}

/** Raio da onda de inversão (0 → 1): sai do miolo e cobre a tela. */
export function invertRadiusAt(t: number): number {
  let v = 0
  for (const b of INVERT_BEATS)
    if (t >= b && t < b + 230) v = 0.05 + 0.95 * prog(t, b, b + 230) ** 0.8
  return v
}

/** Clarão branco por cima de tudo: a saída do túnel no buraco branco. */
export const whiteAt = (t: number): number =>
  window4(t, WHITE_HOLE_MS - 60, WHITE_HOLE_MS, WHITE_HOLE_MS + 40, WHITE_HOLE_MS + 160)

/** Clarão do quasar (o maior), atrás do número. */
export const quasarFlashAt = (t: number): number =>
  window4(t, QUASAR_MS - 10, QUASAR_MS, QUASAR_MS + 60, QUASAR_MS + 280)

/** Força do tremor dentro do canvas (os dois impactos que o overlay não treme). */
export function shakeAt(t: number): number {
  const hit = (at: number, amp: number, ms: number): number =>
    t < at || t > at + ms * 4 ? 0 : amp * Math.exp(-(t - at) / ms)
  return Math.max(hit(WHITE_HOLE_MS, 0.6, 110), hit(QUASAR_MS, 1, 150))
}

/** A malha estufa para cima no buraco branco (0–1) e assenta. */
export const bulgeAt = (t: number): number =>
  window4(t, WHITE_HOLE_MS - 20, WHITE_HOLE_MS + 60, WHITE_HOLE_MS + 160, WHITE_HOLE_MS + 520)

/** Matéria cuspida pelo buraco branco: sai (0 → 1) e depois entra em órbita. */
export const ejectAt = (t: number): number => easeOut(prog(t, WHITE_HOLE_MS, WHITE_HOLE_MS + 450))

/** A matéria se junta no contorno do número. */
export const gatherAt = (t: number): number =>
  easeInOut(prog(t, WHITE_HOLE_MS + 120, VOID_TITLE_MS + 380))

/** O buraco de trás do número: volta pequeno, encolhe e some no colapso. */
export function rebornHoleAt(t: number): number {
  if (t < WHITE_HOLE_MS + 150 || t >= QUASAR_MS) return 0
  return (
    easeOut(prog(t, WHITE_HOLE_MS + 150, COLLAPSE_FROM)) *
    (1 - easeIn(prog(t, COLLAPSE_FROM, QUASAR_MS)))
  )
}

/** Largura do feixe do quasar (0–1): abre de uma vez, pulsa e afina. */
export function beamAt(t: number): number {
  if (t < QUASAR_MS || t >= BEAM_TO) return 0
  const open = easeOut(prog(t, QUASAR_MS, QUASAR_MS + 70))
  const close = 1 - easeInOut(prog(t, QUASAR_MS + 250, BEAM_TO))
  return open * (0.35 + 0.65 * close)
}

/**
 * As ondas do espaço-tempo que estalam no quasar: deslocamento da malha a
 * `d` unidades do centro (some longe da frente da onda e com o tempo).
 */
export function waveAt(t: number, d: number): number {
  const linger = 0.08 * Math.sin(d * 1.3 - t * 0.007) * prog(t, QUASAR_MS + 300, QUASAR_MS + 800)
  return (
    0.7 * ripple(t - WHITE_HOLE_MS, d, 0.02, 900) + ripple(t - QUASAR_MS, d, 0.018, 1600) + linger
  )
}

/** Uma onda que sai do centro a `speed` unidades/ms e acalma em `dur` ms. */
function ripple(lt: number, d: number, speed: number, dur: number): number {
  if (lt < 0 || lt > dur) return 0
  const x = d - lt * speed
  if (x > 0.6) return 0
  // Mais calma perto do centro (lá a folha fica perto da câmera e a onda viraria espinho).
  return Math.sin(x * 2.4) * Math.exp(x * 0.35) * (1 - lt / dur) ** 2 * (d / (d + 2))
}

/** Energia do estalo da malha depois do quasar (a malha acende e acalma). */
export const snapAt = (t: number): number =>
  window4(t, QUASAR_MS - 40, QUASAR_MS + 60, QUASAR_MS + 300, QUASAR_MS + 1300)

/** Quantas partículas cada grupo usa (soma = orçamento). */
export function voidCounts(budget: number): {
  motes: number
  debris: number
  sparks: number
  glints: number
} {
  const b = Math.max(0, Math.floor(budget))
  const debris = Math.min(14, Math.floor(b * 0.18))
  const sparks = Math.floor(b * 0.22)
  const glints = Math.floor(b * 0.1)
  return { debris, sparks, glints, motes: b - debris - sparks - glints }
}
