import { strokeBolt, traceBolt } from './geodeBolt'
import { makeCells, type Cells } from './geodeCells'
import { makeCrackNet } from './geodeCracks'
import { wedgeCells, type Cell } from './geodeShatter'
import { monoSprite } from './geodeMonoArt'
import type { GeodeNumber } from './geodeNumber'
import type { GeodeStage } from './geodeStage'
import {
  CARVE_FROM,
  CARVE_TO,
  DETONATE_AT,
  freezeAt,
  FREEZE_FROM,
  FREEZE_TO,
  MONOLITH_FROM,
  REFORM_AT,
  reformAt,
  shardClock
} from './geodeTimeline'
import { drawGlow, easeOut, prog } from './sceneKit'
import type { Sprite } from './sceneSprite'

/**
 * Ato 5 do marco 50: o monólito sobe atrás dos cacos de vidro, raios talham
 * o número nele faceta por faceta; ele detona em estilhaços que voam, param
 * no ar quando o tempo congela (giram devagar) e voltam se encaixando no
 * número de cristal (o segundo impacto).
 */

const CARVE_COLS = 5
const CARVE_ROWS = 3

export interface Monolith {
  sprite: Sprite
  carve: Cells
  /** Quando cada faceta do número é talhada. */
  carveAt: Float32Array
  /** Estilhaços: cunhas em volta do número e os pedaços de fora. */
  pieces: Cell[]
  /** Por estilhaço: direção x, y (px/ms) e giro. */
  vel: Float32Array
  halo: CanvasGradient
}

export function makeMonolith(
  st: GeodeStage,
  n: number,
  r: () => number,
  c0: CanvasRenderingContext2D
): Monolith {
  const carve = makeCells(CARVE_COLS, CARVE_ROWS, r, 0.5)
  const order = Array.from({ length: carve.polys.length }, (_, i) => i).sort(
    (a, b) => carve.cx[a] + carve.cy[a] * 0.3 - (carve.cx[b] + carve.cy[b] * 0.3)
  )
  const carveAt = new Float32Array(carve.polys.length)
  order.forEach((c, k) => {
    carveAt[c] = CARVE_FROM + (k / order.length) * (CARVE_TO - CARVE_FROM - 80)
  })
  const mo = st.mono
  const reach = Math.hypot(Math.max(st.cx - mo.x, mo.x + mo.w - st.cx), Math.max(st.ny - mo.y, mo.y + mo.h - st.ny))
  const mains = Math.floor(n / 2)
  const net = makeCrackNet(
    { ox: st.cx, oy: st.ny, mains: Math.max(3, mains), branches: 0, reach, step: 22 * st.unit, wobble: 0.6 },
    r
  )
  const pieces = mains >= 3 ? wedgeCells(net, st.fontPx * 0.35, st.fontPx * 0.7, r).cells : []
  const vel = new Float32Array(pieces.length * 3)
  for (let i = 0; i < pieces.length; i++) {
    const a = Math.atan2(pieces[i].cy - st.ny, pieces[i].cx - st.cx) + (r() - 0.5) * 0.5
    const v = (pieces[i].ring ? 0.8 + r() * 0.4 : 1.1 + r() * 0.5) * st.unit
    vel[i * 3] = Math.cos(a) * v
    vel[i * 3 + 1] = Math.sin(a) * v
    vel[i * 3 + 2] = (r() < 0.5 ? -1 : 1) * (0.004 + r() * 0.006)
  }
  const halo = c0.createRadialGradient(st.cx, st.ny, 0, st.cx, st.ny, st.reach * 0.8)
  halo.addColorStop(0, 'rgba(232,121,249,.55)')
  halo.addColorStop(0.3, 'rgba(126,34,206,.35)')
  halo.addColorStop(1, 'rgba(46,16,101,0)')
  return { sprite: monoSprite(st, r), carve, carveAt, pieces, vel, halo }
}

/** Partículas usadas (cada estilhaço do monólito conta). */
export const monoParticles = (m: Monolith): number => m.pieces.length

function tracePoly(ctx: CanvasRenderingContext2D, p: Float32Array, x: number, y: number, w: number, h: number): void {
  ctx.beginPath()
  ctx.moveTo(x + p[0] * w, y + p[1] * h)
  for (let i = 2; i < p.length; i += 2) ctx.lineTo(x + p[i] * w, y + p[i + 1] * h)
  ctx.closePath()
}

function blitSprite(ctx: CanvasRenderingContext2D, sp: Sprite, x = sp.x, y = sp.y, w = sp.w, h = sp.h): void {
  if (sp.canvas) ctx.drawImage(sp.canvas, x, y, w, h)
}

/** O talho: cada faceta do número acende quando o raio dela cai. */
function drawCarving(ctx: CanvasRenderingContext2D, st: GeodeStage, m: Monolith, num: GeodeNumber, t: number): void {
  const c = m.carve
  for (let i = 0; i < c.polys.length; i++) {
    const at = m.carveAt[i]
    if (t < at) continue
    tracePoly(ctx, c.polys[i], num.x, num.y, num.W, num.H)
    ctx.save()
    ctx.clip()
    blitSprite(ctx, num.carved)
    const hot = 1 - prog(t, at, at + 260)
    if (hot > 0) {
      // A faceta recém-talhada brilha (só o algarismo, não o retalho inteiro).
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = hot
      blitSprite(ctx, num.crystal)
    }
    ctx.restore()
    if (t < at + 110) {
      const x = num.x + c.cx[i] * num.W
      const y = num.y + c.cy[i] * num.H
      ctx.beginPath()
      traceBolt(ctx, x + (c.cx[i] - 0.5) * st.w * 0.3, -10, x, y, i * 17 + Math.floor(t / 40), 14, 0.1)
      strokeBolt(ctx, 2.6 * st.unit, 1 - prog(t, at + 40, at + 110))
      ctx.globalCompositeOperation = 'lighter'
      drawGlow(ctx, '#ffffff', x, y, 60 * st.unit, 1 - prog(t, at, at + 160))
      ctx.globalCompositeOperation = 'source-over'
    }
  }
  ctx.globalAlpha = 1
}

/** O monólito inteiro subindo atrás dos cacos, com o número sendo talhado. */
function drawWhole(ctx: CanvasRenderingContext2D, st: GeodeStage, m: Monolith, num: GeodeNumber, t: number): void {
  const k = easeOut(prog(t, MONOLITH_FROM, MONOLITH_FROM + 260))
  ctx.save()
  ctx.translate(0, (1 - k) * st.h * 0.18)
  ctx.globalAlpha = k
  blitSprite(ctx, m.sprite)
  ctx.globalAlpha = 1
  drawCarving(ctx, st, m, num, t)
  // O número talhado esquenta até a detonação.
  const heat = prog(t, CARVE_TO, DETONATE_AT)
  if (heat > 0) {
    ctx.globalAlpha = heat
    blitSprite(ctx, num.crystal)
    ctx.globalCompositeOperation = 'lighter'
    drawGlow(ctx, '#f0abfc', st.cx, st.ny, st.fontPx * (1 + heat), 0.6 * heat)
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
  }
  ctx.restore()
}

/** Um estilhaço: voa (para no congelamento) e depois volta ao lugar no número. */
function drawPiece(
  ctx: CanvasRenderingContext2D,
  st: GeodeStage,
  m: Monolith,
  num: GeodeNumber,
  i: number,
  t: number
): void {
  const mo = st.mono
  const c = m.pieces[i]
  const te = shardClock(t)
  const held = Math.max(0, Math.min(t, FREEZE_TO) - FREEZE_FROM)
  const back = reformAt(t)
  const fly = 340 * (1 - Math.exp(-te / 110))
  const sx = num.W / mo.w
  const sy = num.H / mo.h
  const tx = num.x + (c.cx - mo.x) * sx
  const ty = num.y + (c.cy - mo.y) * sy
  const x = c.cx + m.vel[i * 3] * fly
  const y = c.cy + m.vel[i * 3 + 1] * fly
  const rot = m.vel[i * 3 + 2] * (te + 0.35 * held)
  ctx.save()
  ctx.translate(x + (tx - x) * back, y + (ty - y) * back)
  ctx.rotate(rot * (1 - back))
  ctx.scale(1 + (sx - 1) * back, 1 + (sy - 1) * back)
  ctx.translate(-c.cx, -c.cy)
  ctx.beginPath()
  ctx.rect(mo.x, mo.y, mo.w, mo.h)
  ctx.clip()
  ctx.beginPath()
  const p = c.pts
  ctx.moveTo(p[0], p[1])
  for (let k = 2; k < p.length; k += 2) ctx.lineTo(p[k], p[k + 1])
  ctx.closePath()
  ctx.save()
  ctx.clip()
  ctx.globalAlpha = 1 - back
  blitSprite(ctx, m.sprite)
  blitSprite(ctx, num.crystal)
  ctx.globalAlpha = back
  blitSprite(ctx, num.crystal, mo.x, mo.y, mo.w, mo.h)
  ctx.restore()
  const ice = freezeAt(t)
  ctx.globalCompositeOperation = 'lighter'
  ctx.strokeStyle = ice > 0 ? '#e0f2fe' : '#f0abfc'
  ctx.globalAlpha = (0.45 + 0.55 * ice) * (1 - back)
  ctx.lineWidth = (2 + 2 * ice) * st.unit
  ctx.stroke()
  ctx.globalCompositeOperation = 'source-over'
  ctx.restore()
}

/** A explosão: clarão e luz que se espalha (para no tempo junto com os estilhaços). */
function drawBlast(ctx: CanvasRenderingContext2D, st: GeodeStage, t: number): void {
  const te = shardClock(t)
  const k = (1 - prog(te, 0, 900)) * (1 - reformAt(t))
  if (k <= 0) return
  ctx.globalCompositeOperation = 'lighter'
  drawGlow(ctx, '#f0abfc', st.cx, st.ny, st.reach * (0.3 + 0.5 * prog(te, 0, 200)), 0.9 * k)
  drawGlow(ctx, '#ffffff', st.cx, st.ny, st.fontPx * 0.9 * (1 - prog(te, 0, 120)), 1)
  ctx.globalCompositeOperation = 'source-over'
}

export function drawMonolith(
  ctx: CanvasRenderingContext2D,
  st: GeodeStage,
  m: Monolith,
  num: GeodeNumber,
  t: number
): void {
  if (t < MONOLITH_FROM || t >= REFORM_AT) return
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = prog(t, MONOLITH_FROM, MONOLITH_FROM + 300)
  ctx.fillStyle = m.halo
  ctx.fillRect(0, 0, st.w, st.h)
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
  if (t < DETONATE_AT) {
    drawWhole(ctx, st, m, num, t)
    return
  }
  drawBlast(ctx, st, t)
  for (let i = 0; i < m.pieces.length; i++) drawPiece(ctx, st, m, num, i, t)
}
