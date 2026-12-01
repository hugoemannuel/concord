import { drawGlow, easeIn, easeOut, hexA, prog, sparkle } from './sceneKit'
import type { LumenStage } from './lumenStage'
import { SPECTRUM } from './lumenRefraction'
import { arcsAt, CONVERGE_FROM, novaAt, NOVA_AT, REVEAL_AT } from './lumenTimeline'

/**
 * Ato 6 do marco 70: feixes de todas as cores (em ordem de arco-íris pela
 * volta da tela) convergem no número e ele explode numa supernova: clarão,
 * lampejo horizontal e arcos incompletos com as bordas vermelha e ciano
 * separadas (aberração cromática). Os brilhos que voam saem também na
 * revelação do número.
 */

const BEAMS = 18
const ARCS = 5
const GLINT_LIFE = 750

export interface Nova {
  /** Espessura de cada feixe (não são todos iguais). */
  bw: Float32Array
  sx: Float32Array
  sy: Float32Array
  delay: Float32Array
  color: Uint8Array
  grads: CanvasGradient[]
  arcA: Float32Array
  arcSpan: Float32Array
  /** Cada arco num raio um pouco diferente (não fecham círculos). */
  arcR: Float32Array
  /** Brilhos: direção, velocidade e tamanho. */
  ga: Float32Array
  gv: Float32Array
  gs: Float32Array
}

export function makeNova(
  st: LumenStage,
  glints: number,
  r: () => number,
  c0: CanvasRenderingContext2D
): Nova {
  const sx = new Float32Array(BEAMS)
  const sy = new Float32Array(BEAMS)
  const color = new Uint8Array(BEAMS)
  const grads: CanvasGradient[] = []
  for (let i = 0; i < BEAMS; i++) {
    const a = -Math.PI / 2 + (i / BEAMS) * Math.PI * 2 + (r() - 0.5) * 0.15
    const far = st.reach * (1.05 + r() * 0.3)
    sx[i] = Math.cos(a) * far
    sy[i] = Math.sin(a) * far
    color[i] = Math.floor((i / BEAMS) * SPECTRUM.length)
    const g = c0.createLinearGradient(sx[i], sy[i], 0, 0)
    g.addColorStop(0, hexA(SPECTRUM[color[i]], 0.15))
    g.addColorStop(0.12, hexA(SPECTRUM[color[i]], 0.8))
    g.addColorStop(0.8, hexA(SPECTRUM[color[i]], 0.95))
    g.addColorStop(1, '#ffffff')
    grads.push(g)
  }
  const make = (n: number, f: () => number): Float32Array => Float32Array.from({ length: n }, f)
  return {
    bw: make(BEAMS, () => 0.5 + r() * 0.9),
    sx,
    sy,
    delay: make(BEAMS, () => r() * 140),
    color,
    grads,
    arcA: make(ARCS, () => r() * Math.PI * 2),
    arcSpan: make(ARCS, () => 0.25 + r() * 0.45),
    arcR: make(ARCS * 2, () => 0.88 + r() * 0.24),
    ga: make(glints, () => r() * Math.PI * 2),
    gv: make(glints, () => 0.35 + r() * 0.6),
    gs: make(glints, () => 0.6 + r() * 0.8)
  }
}

/** Os feixes vindo das bordas até o número (contexto já no centro do número). */
export function drawConverge(
  ctx: CanvasRenderingContext2D,
  st: LumenStage,
  n: Nova,
  t: number
): void {
  if (t < CONVERGE_FROM || t > NOVA_AT) return
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < BEAMS; i++) {
    // Cada feixe atravessa a tela em 300 ms; depois engrossa até a supernova.
    const p = easeOut(prog(t, CONVERGE_FROM + n.delay[i], CONVERGE_FROM + n.delay[i] + 300))
    if (p <= 0) continue
    const charge = 1 + 1.2 * easeIn(prog(t, CONVERGE_FROM + 300, NOVA_AT))
    const hx = n.sx[i] * (1 - p)
    const hy = n.sy[i] * (1 - p)
    const len = Math.hypot(n.sx[i], n.sy[i])
    const nx = -n.sy[i] / len
    const ny = n.sx[i] / len
    const w0 = 18 * st.unit * charge * n.bw[i]
    const w1 = 3 * st.unit * charge * n.bw[i]
    ctx.fillStyle = n.grads[i]
    for (const [k, a] of [
      [1, 0.45],
      [0.3, 1]
    ]) {
      ctx.globalAlpha = a
      ctx.beginPath()
      ctx.moveTo(n.sx[i] + nx * w0 * k, n.sy[i] + ny * w0 * k)
      ctx.lineTo(hx + nx * w1 * k, hy + ny * w1 * k)
      ctx.lineTo(hx - nx * w1 * k, hy - ny * w1 * k)
      ctx.lineTo(n.sx[i] - nx * w0 * k, n.sy[i] - ny * w0 * k)
      ctx.closePath()
      ctx.fill()
    }
    drawGlow(ctx, SPECTRUM[n.color[i]], hx, hy, 38 * st.unit, 1)
    sparkle(ctx, hx, hy, 22 * st.unit, '#ffffff', 1, t * 0.006 + i)
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

/** Vermelho por fora, ciano por dentro, um fio branco no meio: a aberração cromática. */
const ARC_LAYERS = [
  { color: '#ff2d55', dr: 1.06, a: 0.9, w: 1 },
  { color: '#22e5ff', dr: 0.94, a: 0.9, w: 1 },
  { color: '#ffffff', dr: 1, a: 0.8, w: 0.45 }
] as const

/** Uma onda de arcos (`q` de 0 a 1): vermelho por fora, ciano por dentro, branco no meio. */
function drawArcWave(
  ctx: CanvasRenderingContext2D,
  st: LumenStage,
  n: Nova,
  q: number,
  wave: number
): void {
  const rad = st.reach * (0.12 + 0.95 * q) * (wave ? 0.8 : 1)
  for (const layer of ARC_LAYERS) {
    ctx.strokeStyle = layer.color
    ctx.lineWidth = ((wave ? 6 : 13) * st.unit * (1 - q) + 1) * layer.w
    ctx.globalAlpha = (1 - q) * layer.a
    ctx.beginPath()
    for (let i = 0; i < ARCS; i++) {
      const a = n.arcA[i] + wave * 1.3 + q * (i % 2 ? 0.5 : -0.5)
      const rr = rad * n.arcR[wave * ARCS + i] * (1 + (layer.dr - 1) * (1 + 2 * q))
      ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr)
      ctx.arc(0, 0, rr, a, a + n.arcSpan[i])
    }
    ctx.stroke()
  }
}

/** Clarão branco, halo ciano e o lampejo horizontal da supernova. */
function drawFlash(ctx: CanvasRenderingContext2D, st: LumenStage, flash: number): void {
  drawGlow(ctx, '#ffffff', 0, 0, st.reach * (0.3 + 0.8 * flash), flash)
  drawGlow(ctx, '#67e8f9', 0, 0, st.reach * 1.4, 0.45 * flash)
  ctx.save()
  ctx.scale(8, 0.1)
  drawGlow(ctx, '#e0faff', 0, 0, st.reach * 0.5, flash)
  ctx.restore()
}

const open = (q: number): boolean => q > 0 && q < 1

/** Clarão, lampejo e os arcos cromáticos se abrindo (duas ondas). */
export function drawNova(ctx: CanvasRenderingContext2D, st: LumenStage, n: Nova, t: number): void {
  const flash = novaAt(t)
  const p = arcsAt(t)
  if (flash <= 0 && !open(p)) return
  ctx.globalCompositeOperation = 'lighter'
  if (flash > 0) drawFlash(ctx, st, flash)
  ctx.lineCap = 'round'
  if (open(p)) drawArcWave(ctx, st, n, p, 0)
  const q = arcsAt(t - 140)
  if (open(q)) drawArcWave(ctx, st, n, q, 1)
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

/** Brilhos que voam do número: na revelação e de novo na supernova. */
export function drawGlints(
  ctx: CanvasRenderingContext2D,
  st: LumenStage,
  n: Nova,
  t: number
): void {
  for (const at of [REVEAL_AT, NOVA_AT]) {
    const lt = t - at
    if (lt < 0 || lt > GLINT_LIFE) continue
    const k = at === NOVA_AT ? 1.6 : 1
    const travel = (1 - (1 - lt / GLINT_LIFE) ** 3) * st.reach * 0.55 * k
    const a = 1 - prog(lt, GLINT_LIFE * 0.5, GLINT_LIFE)
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < n.ga.length; i++) {
      const d = travel * n.gv[i]
      const x = Math.cos(n.ga[i]) * d * 1.3
      const y = Math.sin(n.ga[i]) * d
      drawGlow(ctx, '#67e8f9', x, y, 16 * st.unit * n.gs[i], a * 0.8)
      sparkle(ctx, x, y, 13 * st.unit * n.gs[i] * k, '#ffffff', a, lt * 0.006 + i)
    }
    ctx.globalCompositeOperation = 'source-over'
  }
}
