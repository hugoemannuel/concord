import type { Tex } from './genesisNoise'
import { drawShell } from './genesisShell'
import type { GenesisStage } from './genesisStage'
import { FLASH_MS, novaTimes } from './genesisTimeline'
import { flare } from './genesisFlare'
import { clamp01, drawGlow, easeIn, easeOut, prog } from './sceneKit'

/**
 * Supernovas em cadeia (marco 90, impacto 4): as estrelas-guia das
 * constelações e outras pelo céu explodem uma depois da outra; a onda de cada
 * uma corre até a próxima e a acende, cada vez mais rápido, até o clarão geral.
 */

const COLORS = ['#f472b6', '#fde68a', '#a78bfa'] as const

export interface Novas {
  x: Float32Array
  y: Float32Array
  at: number[]
  /** Estilhaços (partículas): de qual supernova saem e para onde. */
  owner: Uint8Array
  angle: Float32Array
  speed: Float32Array
}

/** Estrelas a mais (fração da tela) para a cadeia cobrir o céu inteiro. */
const EXTRA_WIDE: readonly (readonly [number, number])[] = [
  [0.6, 0.07],
  [0.96, 0.46],
  [0.04, 0.55]
]
const EXTRA_TALL: readonly (readonly [number, number])[] = [
  [0.5, 0.05],
  [0.93, 0.47],
  [0.07, 0.4]
]

/** Monta a cadeia: ordena as estrelas em volta do centro (sentido horário), começando no alto à esquerda. */
export function makeNovas(
  st: GenesisStage,
  leads: { x: number; y: number }[],
  sparks: number,
  r: () => number
): Novas {
  const extra = (st.landscape ? EXTRA_WIDE : EXTRA_TALL).map(([fx, fy]) => ({
    x: fx * st.w,
    y: fy * st.h
  }))
  const pts = [...leads, ...extra]
  const ang = (p: { x: number; y: number }): number => {
    const a = Math.atan2(p.y - st.ny, p.x - st.cx) + Math.PI * 0.75
    return a < 0 ? a + Math.PI * 2 : a
  }
  pts.sort((a, b) => ang(a) - ang(b))
  const owner = new Uint8Array(sparks)
  const angle = new Float32Array(sparks)
  const speed = new Float32Array(sparks)
  for (let i = 0; i < sparks; i++) {
    owner[i] = i % pts.length
    angle[i] = r() * Math.PI * 2
    speed[i] = 0.5 + r() * 0.8
  }
  return {
    x: new Float32Array(pts.map((p) => p.x)),
    y: new Float32Array(pts.map((p) => p.y)),
    at: novaTimes(pts.length),
    owner,
    angle,
    speed
  }
}

const SEG = 14

/** Ponto u (0–1) do arco de i até a próxima, curvado para fora do centro (escreve em out). */
function linkAt(
  st: GenesisStage,
  nv: Novas,
  i: number,
  u: number,
  out: { x: number; y: number }
): void {
  const ax = nv.x[i]
  const ay = nv.y[i]
  const bx = nv.x[i + 1]
  const by = nv.y[i + 1]
  const mx = (ax + bx) / 2
  const my = (ay + by) / 2
  const cx = mx + (mx - st.cx) * 0.45
  const cy = my + (my - st.ny) * 0.45
  const v = 1 - u
  out.x = v * v * ax + 2 * v * u * cx + u * u * bx
  out.y = v * v * ay + 2 * v * u * cy + u * u * by
}

const lp = { x: 0, y: 0 }

/** A onda que corre de uma supernova até a próxima, num arco. */
function drawLink(
  ctx: CanvasRenderingContext2D,
  st: GenesisStage,
  nv: Novas,
  i: number,
  t: number
): void {
  const j = i + 1
  if (j >= nv.x.length) return
  const head = easeIn(prog(t, nv.at[i], nv.at[j]))
  const tail = easeIn(prog(t, nv.at[i] + 60, nv.at[j] + 90))
  if (head <= 0 || tail >= 1) return
  for (let pass = 0; pass < 2; pass++) {
    ctx.globalAlpha = pass === 0 ? 0.35 : 0.9
    ctx.strokeStyle = pass === 0 ? COLORS[i % 3] : '#fff7e0'
    ctx.lineWidth = (pass === 0 ? 12 : 2.5) * st.unit
    ctx.beginPath()
    for (let k = 0; k <= SEG; k++) {
      linkAt(st, nv, i, tail + ((head - tail) * k) / SEG, lp)
      if (k === 0) ctx.moveTo(lp.x, lp.y)
      else ctx.lineTo(lp.x, lp.y)
    }
    ctx.stroke()
  }
  drawGlow(ctx, COLORS[i % 3], lp.x, lp.y, 24 * st.unit, 0.9)
}

function drawOne(
  ctx: CanvasRenderingContext2D,
  st: GenesisStage,
  nv: Novas,
  shells: (Tex | null)[],
  i: number,
  t: number
): void {
  const lt = t - nv.at[i]
  if (lt < -160 || lt > 1000) return
  const x = nv.x[i]
  const y = nv.y[i]
  const u = st.unit
  const color = COLORS[i % 3]
  if (lt < 0) {
    // A estrela incha antes de explodir.
    const k = 1 + lt / 160
    drawGlow(ctx, color, x, y, (14 + 50 * k) * u, 0.8 * k)
    drawGlow(ctx, '#ffffff', x, y, (5 + 14 * k) * u, k)
    return
  }
  const burst = 1 - prog(lt, 0, 380)
  const grow = easeOut(prog(lt, 0, 900))
  const cloud = 1 - prog(lt, 100, 1000)
  drawGlow(ctx, color, x, y, st.min * (0.1 + 0.28 * grow), 0.6 * cloud)
  drawGlow(ctx, '#ffffff', x, y, st.min * (0.05 + 0.1 * (1 - burst)), burst)
  drawShell(
    ctx,
    shells[i % 3],
    x,
    y,
    st.min * 0.44 * grow,
    i * 1.7 + lt * 0.0003,
    0.75 * cloud ** 1.5
  )
  flare(ctx, '#fff7e0', x, y, st.min * (0.2 + 0.5 * burst), burst, 0.12 * i)
  flare(ctx, color, x, y, st.min * 0.3 * burst, 0.7 * burst, Math.PI / 4 + 0.12 * i)
}

function drawShards(ctx: CanvasRenderingContext2D, st: GenesisStage, nv: Novas, t: number): void {
  ctx.lineCap = 'round'
  for (let k = 0; k < nv.owner.length; k++) {
    const i = nv.owner[k]
    const p = prog(t - nv.at[i], 0, 750)
    if (p <= 0 || p >= 1) continue
    const d1 = easeOut(p) * st.min * 0.5 * nv.speed[k]
    const d0 = d1 * 0.6
    const cx = Math.cos(nv.angle[k])
    const cy = Math.sin(nv.angle[k])
    ctx.globalAlpha = 1 - p
    ctx.strokeStyle = COLORS[(i + k) % 3]
    ctx.lineWidth = 2.6 * st.unit
    ctx.beginPath()
    ctx.moveTo(nv.x[i] + cx * d0, nv.y[i] + cy * d0)
    ctx.lineTo(nv.x[i] + cx * d1, nv.y[i] + cy * d1)
    ctx.stroke()
  }
}

export function drawNovas(
  ctx: CanvasRenderingContext2D,
  st: GenesisStage,
  nv: Novas,
  shells: (Tex | null)[],
  t: number
): void {
  if (nv.x.length === 0 || t < nv.at[0] - 200 || t > FLASH_MS + 1100) return
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < nv.x.length; i++) {
    drawLink(ctx, st, nv, i, t)
    drawOne(ctx, st, nv, shells, i, t)
  }
  drawShards(ctx, st, nv, t)
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = clamp01(1)
}
