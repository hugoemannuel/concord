import { easeOut, prog } from './sceneKit'
import { stamp, type Sprite } from './sceneSprite'
import { drawSoft } from './emberGlow'
import { depthY, makeGroundArt, makeRivers, PTS, RIVERS, riverPath, type RiverGeo } from './emberGroundArt'
import type { EmberStage } from './emberStage'
import type { EmberTex } from './emberTextures'
import { lavaAt, SHOCK_FROM, SHOCK_TO } from './emberTimeline'

/**
 * A planície vulcânica: chão de rocha, rachaduras acesas e os rios de lava
 * correndo do pé do vulcão até a câmera. O rio é preenchido com a textura de
 * lava (placas de crosta escura boiando e se partindo) que anda para a
 * câmera; o halo pré-desenhado acende o terreno em volta; respingos estouram
 * pelo caminho. Só aparece até a frente da lava (recorte ondulado). A onda
 * de choque levanta poeira na planície.
 */

const EDGE_STEPS = 16
const SPLASH = 2
const DUST = 9

export interface EmberGround {
  floor: Sprite
  halo: Sprite
  cracks: Sprite
  geo: RiverGeo
  tex: EmberTex
}

export { depthY }

export function makeEmberGround(st: EmberStage, r: () => number, tex: EmberTex): EmberGround {
  const geo = makeRivers(st, r, tex.fbm)
  return { ...makeGroundArt(st, r, tex, geo), geo, tex }
}

/** Índice (com fração) do ponto até onde a lava chegou. */
function frontIndex(depth: Float32Array, front: number): number {
  for (let k = 1; k < PTS; k++) {
    if (depth[k] >= front) return k - 1 + (front - depth[k - 1]) / (depth[k] - depth[k - 1])
  }
  return PTS - 1
}

/** Recorte até a frente da lava, com a borda de baixo ondulando. */
function frontClip(ctx: CanvasRenderingContext2D, st: EmberStage, y: number, t: number): void {
  ctx.beginPath()
  ctx.moveTo(-20, st.horizon - 12)
  ctx.lineTo(st.w + 20, st.horizon - 12)
  for (let i = EDGE_STEPS; i >= 0; i--) {
    const x = (st.w * i) / EDGE_STEPS
    ctx.lineTo(x, y + Math.sin(i * 1.9 + t * 0.01) * (y - st.horizon) * 0.06)
  }
  ctx.closePath()
  ctx.clip()
}

/** A lava andando: a textura desliza para a câmera dentro das fitas. */
function lavaFill(ctx: CanvasRenderingContext2D, st: EmberStage, gr: EmberGround, end: number, t: number, k: number): void {
  const flow = (t * 0.05 * st.unit) % 256
  ctx.save()
  ctx.translate(0, flow)
  ctx.beginPath()
  for (let i = 0; i < RIVERS; i++) riverPath(ctx, gr.geo.edge[i], end + 1, 1, gr.geo.mid[i], flow)
  ctx.globalAlpha = k
  ctx.fillStyle = gr.tex.lava ?? '#ea580c'
  ctx.fill()
  ctx.restore()
}

/** Respingos de lava estourando pelo caminho dos rios. */
function splashes(ctx: CanvasRenderingContext2D, gr: EmberGround, end: number, t: number, k: number): void {
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < RIVERS; i++) {
    for (let j = 0; j < SPLASH; j++) {
      const ph = ((t + i * 211 + j * 397) % 900) / 900
      const n = Math.min(Math.floor(end), 4 + ((i * 5 + j * 7) % (PTS - 4)))
      const w = gr.geo.widths[i][n]
      const x = gr.geo.mid[i][n * 2]
      const y = gr.geo.mid[i][n * 2 + 1] - Math.sin(ph * Math.PI) * w * 1.2
      stamp(ctx, gr.tex.flameWarm, x, y, ph * 3, (w / 128) * 1.4 * (1 - ph * 0.5), k * Math.sin(ph * Math.PI) * 0.9)
    }
  }
  ctx.globalCompositeOperation = 'source-over'
}

/** O chão, as rachaduras acesas e a lava correndo para a câmera. */
export function drawEmberGround(ctx: CanvasRenderingContext2D, st: EmberStage, gr: EmberGround, t: number, k: number): void {
  stamp(ctx, gr.floor, 0, 0, 0, 1, k)
  ctx.globalCompositeOperation = 'lighter'
  stamp(ctx, gr.cracks, 0, 0, 0, 1, k * prog(t, 0, 350) * (0.75 + 0.25 * Math.sin(t * 0.03)))
  ctx.globalCompositeOperation = 'source-over'
  const front = lavaAt(t) * 1.08
  if (front <= 0.001) return
  const end = frontIndex(gr.geo.depth, front)
  ctx.save()
  frontClip(ctx, st, depthY(st, front), t)
  ctx.globalCompositeOperation = 'lighter'
  stamp(ctx, gr.halo, 0, 0, 0, 1, k)
  ctx.globalCompositeOperation = 'source-over'
  lavaFill(ctx, st, gr, end, t, k)
  ctx.restore()
  splashes(ctx, gr, end, t, k)
  ctx.globalCompositeOperation = 'lighter'
  const n = Math.min(PTS - 1, Math.round(end))
  for (let i = 0; i < RIVERS; i++) {
    drawSoft(ctx, '#fb923c', gr.geo.mid[i][n * 2], gr.geo.mid[i][n * 2 + 1], gr.geo.widths[i][n] * 2.2, 0.8 * k)
  }
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

/**
 * A onda de choque: a frente de poeira e calor varrendo a planície (só o
 * lado da câmera), com rolos de poeira levantando na borda.
 */
export function drawShock(ctx: CanvasRenderingContext2D, st: EmberStage, tex: EmberTex, t: number, k: number): void {
  const p = prog(t, SHOCK_FROM, SHOCK_TO)
  if (p <= 0 || p >= 1) return
  const e = easeOut(p)
  const rx = st.w * (0.1 + 1.1 * e)
  const ry = (st.h - st.horizon) * (0.05 + 1.3 * e ** 1.4)
  const a = (1 - p) * k
  for (let i = 0; i < DUST; i++) {
    const ang = 0.25 + (i / (DUST - 1)) * (Math.PI - 0.5)
    const x = st.cx + Math.cos(ang) * rx
    const y = st.horizon + Math.sin(ang) * ry
    const s = ((st.h - st.horizon) / 128) * (0.15 + 0.6 * e) * (0.8 + 0.4 * Math.sin(i * 2.1))
    stamp(ctx, tex.smoke, x, y - s * 30, i + t * 0.002, s, a * 0.8)
  }
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.ellipse(st.cx, st.horizon, rx, ry, 0, 0.2, Math.PI - 0.2)
  ctx.strokeStyle = '#ea580c'
  ctx.globalAlpha = 0.35 * a
  ctx.lineWidth = 30 * st.unit * (0.4 + e)
  ctx.stroke()
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}
