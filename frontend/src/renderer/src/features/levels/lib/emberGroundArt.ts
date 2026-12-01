import { makeSprite, type Sprite } from './sceneSprite'
import type { Fbm } from './emberNoise'
import type { EmberStage } from './emberStage'
import type { EmberTex } from './emberTextures'

/**
 * Peças pré-desenhadas da planície do marco 60: o chão de rocha (textura de
 * ruído, mais quente perto do horizonte), o halo que a lava joga no terreno
 * em volta dos rios e a rede de rachaduras com o brilho vazando. Também a
 * geometria dos rios: o meio serpenteando e a largura que incha e afina.
 */

export const RIVERS = 7
export const PTS = 22

/** Profundidade (0 no horizonte, 1 na base da tela) → y na tela. */
export const depthY = (st: EmberStage, v: number): number =>
  st.horizon + (st.h - st.horizon) * v ** 1.6

export interface RiverGeo {
  /** Centro (x, y) e bordas [esq x, esq y, dir x, dir y] por ponto, de cada rio. */
  mid: Float32Array[]
  edge: Float32Array[]
  widths: Float32Array[]
  depth: Float32Array
}

function riverMid(st: EmberStage, r: () => number, i: number, depth: Float32Array): Float32Array {
  const mid = new Float32Array(PTS * 2)
  const u0 = (i / (RIVERS - 1) - 0.5) * 0.45
  const u1 = (i / (RIVERS - 1) - 0.5) * 2.8 + (r() - 0.5) * 0.35
  const phase = r() * 6
  const wig = 0.05 + r() * 0.06
  for (let k = 0; k < PTS; k++) {
    const v = depth[k]
    const u = u0 + (u1 - u0) * v ** 1.3 + wig * Math.sin(v * 10 + phase)
    mid[k * 2] = st.cx + u * st.w * 0.5 * (0.16 + 0.84 * v)
    mid[k * 2 + 1] = depthY(st, v)
  }
  return mid
}

function edges(mid: Float32Array, wd: Float32Array): Float32Array {
  const out = new Float32Array(PTS * 4)
  for (let k = 0; k < PTS; k++) {
    const a = Math.max(0, k - 1)
    const b = Math.min(PTS - 1, k + 1)
    const dx = mid[b * 2] - mid[a * 2]
    const dy = mid[b * 2 + 1] - mid[a * 2 + 1]
    const len = Math.hypot(dx, dy) || 1
    const half = wd[k] / 2
    out[k * 4] = mid[k * 2] - (dy / len) * half
    out[k * 4 + 1] = mid[k * 2 + 1] + (dx / len) * half
    out[k * 4 + 2] = mid[k * 2] + (dy / len) * half
    out[k * 4 + 3] = mid[k * 2 + 1] - (dx / len) * half
  }
  return out
}

export function makeRivers(st: EmberStage, r: () => number, f: Fbm): RiverGeo {
  const depth = new Float32Array(PTS)
  for (let k = 0; k < PTS; k++) depth[k] = (k / (PTS - 1)) * 1.08
  const geo: RiverGeo = { mid: [], edge: [], widths: [], depth }
  for (let i = 0; i < RIVERS; i++) {
    const m = riverMid(st, r, i, depth)
    const wd = new Float32Array(PTS)
    const fat = 0.7 + r() * 0.7
    for (let k = 0; k < PTS; k++) {
      // A largura incha e afina pelo caminho (ruído), crescendo para a câmera.
      const swell = 0.45 + 1.1 * f(i * 0.13, depth[k] * 0.5, 3, 8)
      wd[k] = (2 + 40 * depth[k] ** 1.5) * st.unit * fat * swell
    }
    geo.mid.push(m)
    geo.widths.push(wd)
    geo.edge.push(edges(m, wd))
  }
  return geo
}

/** Caminho da fita de um rio (até o ponto `end`), com o deslocamento `oy`. */
export function riverPath(g: CanvasRenderingContext2D, e: Float32Array, end: number, scale: number, mid: Float32Array, oy: number): void {
  const n = Math.min(PTS - 1, Math.ceil(end))
  g.moveTo(mid[0] + (e[0] - mid[0]) * scale, mid[1] + (e[1] - mid[1]) * scale - oy)
  for (let k = 1; k <= n; k++) g.lineTo(mid[k * 2] + (e[k * 4] - mid[k * 2]) * scale, mid[k * 2 + 1] + (e[k * 4 + 1] - mid[k * 2 + 1]) * scale - oy)
  for (let k = n; k >= 0; k--) g.lineTo(mid[k * 2] + (e[k * 4 + 2] - mid[k * 2]) * scale, mid[k * 2 + 1] + (e[k * 4 + 3] - mid[k * 2 + 1]) * scale - oy)
  g.closePath()
}

function paintFloor(g: CanvasRenderingContext2D, st: EmberStage, tex: EmberTex): void {
  const rock = g.createPattern(tex.rockTile, 'repeat')
  g.fillStyle = rock ?? '#140706'
  g.fillRect(0, st.horizon, st.w, st.h - st.horizon)
  const grad = g.createLinearGradient(0, st.horizon, 0, st.h)
  grad.addColorStop(0, 'rgba(120,36,14,.55)')
  grad.addColorStop(0.15, 'rgba(10,3,3,.35)')
  grad.addColorStop(1, 'rgba(0,0,0,.55)')
  g.fillStyle = grad
  g.fillRect(0, st.horizon, st.w, st.h - st.horizon)
}

/** O brilho que a lava joga no chão em volta (borrado, pré-desenhado). */
function paintHalo(g: CanvasRenderingContext2D, geo: RiverGeo, res: number): void {
  for (let pass = 0; pass < 2; pass++) {
    g.filter = `blur(${(pass === 0 ? 40 : 12) * res}px)`
    g.fillStyle = pass === 0 ? 'rgba(185,28,28,.55)' : 'rgba(234,88,12,.7)'
    for (let i = 0; i < RIVERS; i++) {
      g.beginPath()
      riverPath(g, geo.edge[i], PTS - 1, pass === 0 ? 2.4 : 1.2, geo.mid[i], 0)
      g.fill()
    }
  }
  g.filter = 'none'
}

/** Rachaduras ramificadas pela planície, com brilho largo vazando. */
function paintCracks(g: CanvasRenderingContext2D, st: EmberStage, r: () => number, res: number): void {
  g.lineCap = 'round'
  g.lineJoin = 'round'
  const pts = new Float32Array(16)
  for (let i = 0; i < 24; i++) {
    let v = 0.08 + r() * 0.92
    let x = r() * st.w
    let ang = (r() - 0.5) * Math.PI
    for (let k = 0; k < 8; k++) {
      pts[k * 2] = x
      pts[k * 2 + 1] = depthY(st, v)
      ang += (r() - 0.5) * 0.8
      const step = (12 + 40 * v) * st.unit
      x += Math.cos(ang) * step
      v = Math.min(1.05, Math.max(0.02, v + (Math.sin(ang) * step * 0.4) / (st.h - st.horizon)))
    }
    const w = (0.6 + 2.4 * v) * st.unit
    for (let pass = 0; pass < 3; pass++) {
      g.beginPath()
      for (let k = 0; k < 8; k++) g.lineTo(pts[k * 2], pts[k * 2 + 1])
      g.shadowColor = '#c2410c'
      g.shadowBlur = [34, 14, 0][pass] * res
      g.strokeStyle = ['rgba(154,52,18,.45)', 'rgba(234,88,12,.8)', 'rgba(253,230,138,.6)'][pass]
      g.lineWidth = w * [6, 1.2, 0.35][pass]
      g.stroke()
    }
  }
  g.shadowBlur = 0
}

export function makeGroundArt(st: EmberStage, r: () => number, tex: EmberTex, geo: RiverGeo): { floor: Sprite; halo: Sprite; cracks: Sprite } {
  const span = st.h - st.horizon
  return {
    floor: makeSprite(0, st.horizon, st.w, span, 0.5, (g) => paintFloor(g, st, tex)),
    halo: makeSprite(0, st.horizon - 10, st.w, span + 10, 0.35, (g) => paintHalo(g, geo, 0.35)),
    cracks: makeSprite(0, st.horizon, st.w, span, 0.5, (g) => paintCracks(g, st, r, 0.5))
  }
}
