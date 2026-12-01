import { flare } from './genesisFlare'
import { glyphPath, glyphStars, indexAt, pointAt, type GlyphPath } from './genesisGlyphs'
import type { GenesisStage } from './genesisStage'
import {
  COMET_FROM,
  COMET_TO,
  FLASH_MS,
  GENESIS_MS,
  GENESIS_TITLE_MS,
  WRITE_FROM,
  writeAt,
  WRITE_TO
} from './genesisTimeline'
import { clamp01, drawGlow, easeIn, easeInOut, easeOut, prog, sparkle, window4 } from './sceneKit'
import { titlePop } from './tideTimeline'

/**
 * O cometa do marco 90 e o número que ele escreve: o cometa nasce do anel de
 * diamante, dá a volta e costura as estrelas do número (cada uma acende quando
 * ele passa, ligada à anterior por um fio de luz), deixando poeira de ouro
 * caindo do traço; depois sai pelo alto. O número entra como o título em DOM.
 */

const TAIL = 24
const TAIL_DT = 19
/** De onde o cometa nasce (o anel de diamante) e para onde vai no fim. */
export interface CometEnds {
  x0: number
  y0: number
}

export interface Comet {
  path: GlyphPath
  stars: Float32Array
  /** Degradê do número (como o do título em DOM), no espaço do número. */
  fill: CanvasGradient
  ends: CometEnds
  dust: { seed: Float32Array; drift: Float32Array }
}

export function makeComet(
  st: GenesisStage,
  level: number,
  dust: number,
  ends: CometEnds,
  r: () => number,
  c0: CanvasRenderingContext2D
): Comet {
  const path = glyphPath(String(level), st.fontPx)
  const fill = c0.createLinearGradient(0, -st.fontPx * 0.38, 0, st.fontPx * 0.38)
  fill.addColorStop(0, '#ffffff')
  fill.addColorStop(0.45, '#fde68a')
  fill.addColorStop(1, '#f472b6')
  const seed = new Float32Array(dust)
  const drift = new Float32Array(dust)
  for (let i = 0; i < dust; i++) {
    seed[i] = r()
    drift[i] = (r() - 0.5) * 2
  }
  return { path, stars: glyphStars(path, st.fontPx * 0.105), fill, ends, dust: { seed, drift } }
}

const pt = { x: 0, y: 0 }
const head = { x: 0, y: 0 }

/** O número na tela no instante t (como o título em DOM): escala, subida e transparência. */
function numberFrame(t: number): { alpha: number; scale: number; lift: number } {
  return titlePop(Math.max(t, GENESIS_TITLE_MS + 1), GENESIS_TITLE_MS, GENESIS_MS)
}

/** Onde está a cabeça do cometa no instante t (escreve em out). */
export function cometAt(
  st: GenesisStage,
  cm: Comet,
  t: number,
  out: { x: number; y: number }
): boolean {
  if (t < COMET_FROM || t > COMET_TO) return false
  const fr = numberFrame(t)
  if (t < WRITE_FROM) {
    // Do anel de diamante, numa curva larga por cima, até o começo do traço.
    const u = easeInOut(prog(t, COMET_FROM, WRITE_FROM))
    pointAt(cm.path, 0, pt)
    const sx = st.cx + pt.x * fr.scale
    const sy = st.ny + pt.y * fr.scale
    const cx = st.cx + st.w * 0.32
    const cy = st.ny - st.h * 0.55
    out.x = (1 - u) ** 2 * cm.ends.x0 + 2 * (1 - u) * u * cx + u * u * sx
    out.y = (1 - u) ** 2 * cm.ends.y0 + 2 * (1 - u) * u * cy + u * u * sy
    return true
  }
  if (t <= WRITE_TO) {
    pointAt(cm.path, writeAt(t) * cm.path.total, pt)
    out.x = st.cx + pt.x * fr.scale
    out.y = st.ny - fr.lift + pt.y * fr.scale
    return true
  }
  // Sai subindo para a direita e acelera.
  const u = easeIn(prog(t, WRITE_TO, COMET_TO))
  pointAt(cm.path, cm.path.total, pt)
  const ex = st.cx + pt.x * fr.scale
  const ey = st.ny + pt.y * fr.scale
  out.x = ex + u * st.w * 0.7
  out.y = ey - u * (ey + st.h * 0.25) + Math.sin(u * Math.PI) * st.h * 0.12
  return true
}

const prev = { x: 0, y: 0 }

/** Cauda: as posições passadas da cabeça (sem guardar histórico), cada vez mais finas. */
function drawTail(ctx: CanvasRenderingContext2D, st: GenesisStage, cm: Comet, t: number): void {
  if (!cometAt(st, cm, t, prev)) return
  ctx.lineCap = 'round'
  for (let k = 1; k <= TAIL; k++) {
    if (!cometAt(st, cm, t - k * TAIL_DT, pt)) break
    const f = 1 - k / TAIL
    for (let pass = 0; pass < 2; pass++) {
      ctx.globalAlpha = pass === 0 ? 0.3 * f : 0.85 * f * f
      ctx.strokeStyle = pass === 0 ? '#f472b6' : '#fde68a'
      ctx.lineWidth = (pass === 0 ? 34 : 10) * st.unit * (0.2 + 0.8 * f)
      ctx.beginPath()
      ctx.moveTo(prev.x, prev.y)
      ctx.lineTo(pt.x, pt.y)
      ctx.stroke()
    }
    prev.x = pt.x
    prev.y = pt.y
  }
}

function drawHead(ctx: CanvasRenderingContext2D, st: GenesisStage, cm: Comet, t: number): void {
  if (!cometAt(st, cm, t, head)) return
  const u = st.unit
  const born = prog(t, COMET_FROM, COMET_FROM + 120)
  drawGlow(ctx, '#f472b6', head.x, head.y, 120 * u, 0.3 * born)
  drawGlow(ctx, '#fde68a', head.x, head.y, 50 * u, 0.95 * born)
  drawGlow(ctx, '#ffffff', head.x, head.y, 17 * u, born)
  flare(ctx, '#fff7e0', head.x, head.y, 80 * u, 0.9 * born, t * 0.002)
  sparkle(ctx, head.x, head.y, 14 * u, '#ffffff', born, t * 0.004)
}

/**
 * Passadas do traço, de fora para dentro: três halos (rosa, rosa, ouro) que
 * somam um brilho macio, o degradê e o miolo branco. Fio ao escrever, traço
 * cheio depois.
 */
const THREAD = [0.14, 0.09, 0.05, 0.024, 0.01] as const
const FULL = [0.36, 0.26, 0.18, 0.11, 0.036] as const
const PASS_ALPHA = [0.07, 0.12, 0.22, 1, 0.85] as const
const PASS_COLOR = ['#db2777', '#ec4899', '#fbbf24', '', '#ffffff'] as const
const PASSES = PASS_ALPHA.length
const FILL_PASS = 3

/** O traço escrito até agora: fios finos entre as estrelas, que engrossam quando o número fecha. */
function strokeWritten(
  ctx: CanvasRenderingContext2D,
  st: GenesisStage,
  cm: Comet,
  upTo: number,
  full: number,
  glow: number
): void {
  const p = cm.path
  const last = indexAt(p, upTo)
  if (last < 0) return
  pointAt(p, upTo, pt)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (let pass = 0; pass < PASSES; pass++) {
    ctx.globalAlpha = Math.min(1, PASS_ALPHA[pass] * (1 + glow))
    ctx.strokeStyle = pass === FILL_PASS ? cm.fill : PASS_COLOR[pass]
    ctx.lineWidth = st.fontPx * (THREAD[pass] + (FULL[pass] - THREAD[pass]) * full)
    ctx.beginPath()
    for (let i = 0; i <= last; i++) {
      if (p.pen[i]) ctx.lineTo(p.pts[i * 2], p.pts[i * 2 + 1])
      else ctx.moveTo(p.pts[i * 2], p.pts[i * 2 + 1])
    }
    if (last + 1 < p.pen.length && p.pen[last + 1]) ctx.lineTo(pt.x, pt.y)
    ctx.stroke()
  }
}

function drawNumberStars(
  ctx: CanvasRenderingContext2D,
  st: GenesisStage,
  cm: Comet,
  upTo: number,
  t: number
): void {
  const u = st.unit
  for (let i = 0; i < cm.stars.length; i++) {
    const at = cm.stars[i]
    if (at > upTo) break
    pointAt(cm.path, at, pt)
    const age = clamp01((upTo - at) / (st.fontPx * 0.5))
    const pop = 1 + 1.4 * (1 - age)
    const tw = 0.75 + 0.25 * Math.sin(t * 0.013 + i * 1.7)
    drawGlow(ctx, '#fde68a', pt.x, pt.y, 22 * u * pop * tw, 0.55)
    drawGlow(ctx, '#ffffff', pt.x, pt.y, 9 * u * pop * tw, 0.95)
    sparkle(ctx, pt.x, pt.y, Math.min(10 * u * pop * tw, 18 * u), '#ffffff', 0.95, i * 0.4)
  }
}

/** O número: o que o cometa já escreveu, e o brilho depois do clarão. */
export function drawNumber(
  ctx: CanvasRenderingContext2D,
  st: GenesisStage,
  cm: Comet,
  t: number,
  fade: number
): void {
  if (t < WRITE_FROM) return
  const fr = numberFrame(t)
  const alpha = fr.alpha * fade
  if (alpha <= 0.002) return
  const upTo = writeAt(t) * cm.path.total
  const glow = window4(t, FLASH_MS - 30, FLASH_MS + 80, FLASH_MS + 300, FLASH_MS + 1100)
  ctx.globalCompositeOperation = 'lighter'
  drawGlow(
    ctx,
    '#db2777',
    st.cx,
    st.ny - fr.lift,
    st.fontPx * (1.1 + 0.5 * glow),
    (0.25 + 0.4 * glow) * alpha * prog(t, WRITE_FROM, WRITE_TO)
  )
  drawGlow(
    ctx,
    '#fbbf24',
    st.cx,
    st.ny - fr.lift,
    st.fontPx * (0.7 + 0.4 * glow),
    (0.18 + 0.4 * glow) * alpha * prog(t, WRITE_TO - 200, WRITE_TO + 300)
  )
  ctx.globalCompositeOperation = 'source-over'
  ctx.save()
  ctx.translate(st.cx, st.ny - fr.lift)
  ctx.scale(fr.scale, fr.scale)
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = alpha
  strokeWritten(ctx, st, cm, upTo, easeOut(prog(t, WRITE_TO - 120, WRITE_TO + 380)), glow)
  drawNumberStars(ctx, st, cm, upTo, t)
  ctx.restore()
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

const DUST_LIFE = 520

/** Poeira de ouro: cada grão nasce na cabeça do cometa, cai e apaga (e renasce). */
function drawDust(ctx: CanvasRenderingContext2D, st: GenesisStage, cm: Comet, t: number): void {
  const { seed, drift } = cm.dust
  for (let i = 0; i < seed.length; i++) {
    const off = seed[i] * DUST_LIFE
    const age = (t - COMET_FROM - off) % DUST_LIFE
    const born = t - age
    if (t - COMET_FROM < off || born > COMET_TO - 100 || !cometAt(st, cm, born, pt)) continue
    const k = age / DUST_LIFE
    const x = pt.x + drift[i] * 40 * st.unit * k
    const y = pt.y + (60 * k + 160 * k * k) * st.unit
    drawGlow(ctx, '#fde68a', x, y, 7 * st.unit * (1 - k), (1 - k) * 0.9)
    sparkle(ctx, x, y, 5 * st.unit * (1 - k * 0.5), '#ffffff', 1 - k, t * 0.01 + i)
  }
}

export function drawComet(
  ctx: CanvasRenderingContext2D,
  st: GenesisStage,
  cm: Comet,
  t: number
): void {
  if (t < COMET_FROM || t > COMET_TO + TAIL * TAIL_DT) return
  ctx.globalCompositeOperation = 'lighter'
  drawDust(ctx, st, cm, t)
  drawTail(ctx, st, cm, t)
  drawHead(ctx, st, cm, t)
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}
