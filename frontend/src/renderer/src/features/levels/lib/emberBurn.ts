import { drawGlow } from './sceneKit'
import { drawSoft } from './emberGlow'
import { stamp } from './sceneSprite'
import type { Dragon } from './emberDragon'
import type { FlameArt } from './emberEruption'
import type { EmberStage } from './emberStage'
import { BREATH_FROM, breathAt, EMBER_IMPACT_MS, holeAt } from './emberTimeline'

/**
 * Impacto 1: o sopro do dragão (parede de fogo vindo na câmera) e a imagem
 * queimando como papel. Buracos de contorno irregular abrem, crescem e se
 * juntam; a borda tem a faixa incandescente, o carvão preto e a mancha
 * marrom de chamuscado. Dentro dos buracos aparece a forja.
 */

const HOLES = 9
const VERTS = 44
const WALL = 24
/** Faixas do chamuscado: largura, alfa. */
const SCORCH = [150, 0.35, 105, 0.45, 72, 0.6, 50, 0.8]

export interface Burn {
  x: Float32Array
  y: Float32Array
  from: Float32Array
  len: Float32Array
  max: Float32Array
  /** Contorno de cada buraco: raio relativo por vértice ([buraco * VERTS + v]). */
  shape: Float32Array
  /** Bolas de fogo do sopro: ângulo e fase. */
  wallA: Float32Array
  wallP: Float32Array
}

export function makeBurn(st: EmberStage, r: () => number): Burn {
  const b: Burn = {
    x: new Float32Array(HOLES),
    y: new Float32Array(HOLES),
    from: new Float32Array(HOLES),
    len: new Float32Array(HOLES),
    max: new Float32Array(HOLES),
    shape: new Float32Array(HOLES * VERTS),
    wallA: new Float32Array(WALL),
    wallP: new Float32Array(WALL)
  }
  for (let i = 0; i < HOLES; i++) {
    const first = i === 0
    b.x[i] = first ? st.cx : st.w * (0.08 + 0.84 * ((i * 0.618 + r() * 0.2) % 1))
    b.y[i] = first ? st.ny : st.h * (0.1 + 0.8 * r())
    b.from[i] = EMBER_IMPACT_MS + (first ? 30 : 40 + r() * 160)
    b.len[i] = first ? 400 : 230 + r() * 120
    b.max[i] = st.reach * (first ? 1.3 : 0.28 + r() * 0.3)
    const a = r() * 6
    const c = r() * 6
    const e = r() * 6
    for (let v = 0; v < VERTS; v++) {
      const th = (v / VERTS) * Math.PI * 2
      b.shape[i * VERTS + v] =
        1 + 0.16 * Math.sin(3 * th + a) + 0.1 * Math.sin(5 * th + c) + 0.06 * Math.sin(11 * th + e) + (r() - 0.5) * 0.1
    }
  }
  for (let i = 0; i < WALL; i++) {
    b.wallA[i] = (i / WALL) * Math.PI * 2 + r() * 0.3
    b.wallP[i] = r()
  }
  return b
}

/** A parede de fogo saindo da boca e crescendo até cobrir a tela. */
export function drawBreath(ctx: CanvasRenderingContext2D, st: EmberStage, art: FlameArt, d: Dragon, b: Burn, t: number): void {
  const k = breathAt(t)
  if (k <= 0.002 || t < BREATH_FROM) return
  const mx = d.mouth.x
  const my = d.mouth.y
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < WALL; i++) {
    const ph = (b.wallP[i] + (t - BREATH_FROM) * 0.004) % 1
    const dist = (0.12 + ph) * st.reach * 1.1 * (0.25 + 0.75 * k)
    const x = mx + Math.cos(b.wallA[i]) * dist
    const y = my + Math.sin(b.wallA[i]) * dist * 0.8
    const s = (st.reach / 128) * (0.12 + 0.9 * ph) * (0.4 + 0.6 * k)
    stamp(ctx, ph < 0.5 ? art.warm : art.red, x, y, i + t * 0.003, s * 1.3, k * 0.45 * (1 - ph * 0.6))
  }
  drawSoft(ctx, '#fff7d6', mx, my, st.reach * (0.2 + 0.8 * k), 0.5 * k)
  drawSoft(ctx, '#7c3aed', mx, my, st.reach * 0.45 * k, 0.6 * k)
  ctx.globalAlpha = 0.75 * k * k
  ctx.fillStyle = '#f97316'
  ctx.fillRect(0, 0, st.w, st.h)
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

/** Raio do buraco `i` no instante `t` (0 enquanto não começou). */
const holeR = (b: Burn, i: number, t: number): number => holeAt(t, b.from[i], b.len[i]) * b.max[i]

function holePath(ctx: CanvasRenderingContext2D, b: Burn, i: number, R: number, t: number): void {
  for (let v = 0; v < VERTS; v++) {
    const th = (v / VERTS) * Math.PI * 2
    const rr = R * (b.shape[i * VERTS + v] + 0.03 * Math.sin(t * 0.03 + v * 1.7))
    const x = b.x[i] + Math.cos(th) * rr
    const y = b.y[i] + Math.sin(th) * rr
    if (v === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
}

/** Caminho com todos os buracos já abertos (a união, para recortar a forja). */
function allHoles(ctx: CanvasRenderingContext2D, b: Burn, t: number): boolean {
  let any = false
  ctx.beginPath()
  for (let i = 0; i < HOLES; i++) {
    const R = holeR(b, i, t)
    if (R < 1) continue
    holePath(ctx, b, i, R, t)
    any = true
  }
  return any
}

/** Chamas lambendo a borda e brasas vivas piscando nela. */
function edgeFlames(ctx: CanvasRenderingContext2D, st: EmberStage, art: FlameArt, b: Burn, t: number): void {
  ctx.globalCompositeOperation = 'lighter'
  const u = st.unit
  for (let i = 0; i < HOLES; i++) {
    const R = holeR(b, i, t)
    if (R < 1 || R > st.reach * 1.4) continue
    for (let v = i % 2; v < VERTS; v += 2) {
      const th = (v / VERTS) * Math.PI * 2
      const rr = R * b.shape[i * VERTS + v] + 6 * u
      const fl = 0.55 + 0.45 * Math.sin(t * 0.04 + v * 2.1 + i)
      const x = b.x[i] + Math.cos(th) * rr
      const y = b.y[i] + Math.sin(th) * rr
      if (v % 4 < 2) stamp(ctx, v % 8 < 4 ? art.warm : art.red, x, y - 12 * u * fl, v + t * 0.004, 0.36 * u * fl, 0.85)
      else drawGlow(ctx, '#fde68a', x, y, 5 * u * fl, fl)
    }
  }
  ctx.globalCompositeOperation = 'source-over'
}

/** Borda de papel enrolando: uma linha clara e irregular um pouco fora do carvão. */
function curl(ctx: CanvasRenderingContext2D, st: EmberStage, b: Burn, t: number): void {
  ctx.beginPath()
  for (let i = 0; i < HOLES; i++) {
    const R = holeR(b, i, t)
    if (R >= 1) holePath(ctx, b, i, R + 20 * st.unit, t * 0.7)
  }
  ctx.strokeStyle = 'rgba(150,96,58,.45)'
  ctx.lineWidth = 5 * st.unit
  ctx.stroke()
}

/**
 * As bordas queimando por cima da imagem antiga: chamuscado, papel enrolando,
 * carvão e brasa, com chamas lambendo. Depois `inside` desenha a forja
 * recortada pelos buracos (a metade de dentro das bordas some embaixo dela).
 */
export function drawBurn(ctx: CanvasRenderingContext2D, st: EmberStage, art: FlameArt, b: Burn, t: number, inside: () => void): void {
  if (!allHoles(ctx, b, t)) return
  const u = st.unit
  ctx.lineJoin = 'round'
  // Chamuscado em degradê: cada faixa mais escura e mais fina.
  ctx.globalCompositeOperation = 'multiply'
  ctx.strokeStyle = '#7c2d12'
  for (let i = 0; i < SCORCH.length; i += 2) {
    ctx.globalAlpha = SCORCH[i + 1]
    ctx.lineWidth = SCORCH[i] * u
    ctx.stroke()
  }
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
  curl(ctx, st, b, t)
  allHoles(ctx, b, t)
  ctx.globalAlpha = 0.95
  ctx.strokeStyle = '#040101'
  ctx.lineWidth = 32 * u
  ctx.stroke()
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = 0.35
  ctx.strokeStyle = '#ea580c'
  ctx.lineWidth = 40 * u
  ctx.stroke()
  ctx.globalAlpha = 0.6
  ctx.strokeStyle = '#f97316'
  ctx.lineWidth = 14 * u
  ctx.stroke()
  ctx.globalAlpha = 0.5
  ctx.strokeStyle = '#fde68a'
  ctx.lineWidth = 4 * u
  ctx.stroke()
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
  ctx.save()
  ctx.clip()
  inside()
  ctx.restore()
  edgeFlames(ctx, st, art, b, t)
}
