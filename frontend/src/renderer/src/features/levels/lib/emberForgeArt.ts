import { makeSprite, type Sprite } from './sceneSprite'
import { dither } from './emberGlow'
import type { EmberStage } from './emberStage'
import type { EmberTex } from './emberTextures'

/**
 * Peças pré-desenhadas da forja dentro do vulcão: as paredes de rocha
 * iluminadas de baixo com a boca da cratera aberta para o céu violeta, o
 * halo das cascatas nas paredes e as correntes penduradas (camada de
 * paralaxe). Também a geometria das cascatas e da boca.
 */

export const OPEN_PTS = 16
export const FALLS = 4
export const FALL_PTS = 10

export interface ForgeGeo {
  /** Boca da cratera (x, y por vértice). */
  open: Float32Array
  /** Cascatas: pontos (x, y) e largura de cada uma. */
  falls: Float32Array[]
  fallW: Float32Array
  /** Linha da margem do lago de metal. */
  lakeY: number
}

/** Linha da margem do lago de metal (embaixo do número). */
export const forgeLakeY = (st: EmberStage): number =>
  Math.min(st.h * 0.82, Math.max(st.ny + st.fontPx * 0.9, st.h * 0.6))

export function makeForgeGeo(st: EmberStage, r: () => number): ForgeGeo {
  const open = new Float32Array(OPEN_PTS * 2)
  const rx = st.w * 0.4
  const ry = Math.min(st.h * 0.24, st.w * 0.28)
  for (let i = 0; i < OPEN_PTS; i++) {
    const a = (i / OPEN_PTS) * Math.PI * 2
    const j = 1 + (r() - 0.5) * 0.18
    open[i * 2] = st.cx + Math.cos(a) * rx * j
    open[i * 2 + 1] = st.h * 0.01 + Math.sin(a) * ry * j
  }
  const lakeY = forgeLakeY(st)
  const falls: Float32Array[] = []
  const fallW = new Float32Array(FALLS)
  for (let i = 0; i < FALLS; i++) {
    const pts = new Float32Array(FALL_PTS * 2)
    const side = i < FALLS / 2 ? -1 : 1
    const x0 = st.cx + side * st.w * (0.3 + 0.14 * (i % 2) + r() * 0.04)
    const y0 = st.h * (0.16 + r() * 0.12)
    for (let k = 0; k < FALL_PTS; k++) {
      const v = k / (FALL_PTS - 1)
      pts[k * 2] = x0 + side * v * st.w * 0.03 + Math.sin(v * 7 + i) * st.w * 0.012
      pts[k * 2 + 1] = y0 + (lakeY + 10 - y0) * v
    }
    falls.push(pts)
    fallW[i] = (12 + r() * 10) * st.unit
  }
  return { open, falls, fallW, lakeY }
}

/** Contorno liso da boca da cratera (curvas pelos pontos médios). */
export function traceOpening(g: CanvasRenderingContext2D, pts: Float32Array): void {
  const n = pts.length / 2
  g.beginPath()
  g.moveTo((pts[0] + pts[2]) / 2, (pts[1] + pts[3]) / 2)
  for (let i = 1; i <= n; i++) {
    const a = i % n
    const b = (i + 1) % n
    g.quadraticCurveTo(pts[a * 2], pts[a * 2 + 1], (pts[a * 2] + pts[b * 2]) / 2, (pts[a * 2 + 1] + pts[b * 2 + 1]) / 2)
  }
  g.closePath()
}

/** Cascata: fita que alarga descendo (do fio no alto ao leque embaixo). */
export function traceFall(g: CanvasRenderingContext2D, pts: Float32Array, w: number, oy: number): void {
  const n = pts.length / 2
  g.beginPath()
  for (let k = 0; k < n; k++) g.lineTo(pts[k * 2] - w * (0.25 + 1.8 * (k / (n - 1)) ** 2), pts[k * 2 + 1] - oy)
  for (let k = n - 1; k >= 0; k--) g.lineTo(pts[k * 2] + w * (0.25 + 1.8 * (k / (n - 1)) ** 2), pts[k * 2 + 1] - oy)
  g.closePath()
}

function paintWalls(g: CanvasRenderingContext2D, st: EmberStage, geo: ForgeGeo, tex: EmberTex, r: () => number): void {
  g.fillStyle = g.createPattern(tex.rockTile, 'repeat') ?? '#1c0908'
  g.fillRect(0, 0, st.w, st.h)
  // Luz de baixo (o lago e as cascatas) subindo pelas paredes; o alto no escuro.
  const light = g.createLinearGradient(0, 0, 0, st.h)
  light.addColorStop(0, 'rgba(0,0,0,.75)')
  light.addColorStop(0.45, 'rgba(30,6,4,.35)')
  light.addColorStop(0.85, 'rgba(194,65,12,.35)')
  light.addColorStop(1, 'rgba(251,146,60,.5)')
  g.fillStyle = light
  g.fillRect(0, 0, st.w, st.h)
  // Costelas de rocha verticais (sombra e aresta quente).
  for (let i = 0; i < 14; i++) {
    const x = r() * st.w
    const wd = st.w * (0.02 + r() * 0.05)
    g.fillStyle = 'rgba(0,0,0,.35)'
    g.beginPath()
    g.moveTo(x, st.h * (0.1 + r() * 0.3))
    g.quadraticCurveTo(x + wd, st.h * 0.6, x + wd * 0.4, st.h)
    g.lineTo(x - wd * 0.4, st.h)
    g.closePath()
    g.fill()
  }
  for (let i = 0; i < FALLS; i++) {
    g.filter = 'blur(24px)'
    traceFall(g, geo.falls[i], geo.fallW[i] * 2.6, 0)
    g.fillStyle = 'rgba(234,88,12,.55)'
    g.fill()
  }
  g.filter = 'none'
  traceOpening(g, geo.open)
  const sky = g.createLinearGradient(0, 0, 0, st.h * 0.26)
  sky.addColorStop(0, '#05030b')
  sky.addColorStop(0.7, '#1b0c30')
  sky.addColorStop(1, '#3b1a4a')
  g.fillStyle = sky
  g.fill()
  g.save()
  g.clip()
  for (let i = 0; i < 80; i++) {
    g.globalAlpha = 0.25 + r() * 0.6
    g.fillStyle = i % 4 === 0 ? '#c4b5fd' : '#fde68a'
    g.fillRect(r() * st.w, r() * st.h * 0.26, 1.5, 1.5)
  }
  g.globalAlpha = 1
  g.restore()
  // Borda da boca: rocha recortada contra o céu, acesa por baixo.
  traceOpening(g, geo.open)
  g.filter = 'blur(6px)'
  g.strokeStyle = 'rgba(194,65,12,.6)'
  g.lineWidth = 8
  g.stroke()
  g.filter = 'none'
  if (g.canvas) dither(g, g.canvas.width, g.canvas.height, 0)
}

/** Correntes penduradas do alto, escuras com o lado de baixo aceso. */
function paintChains(g: CanvasRenderingContext2D, st: EmberStage, r: () => number): void {
  const u = st.unit
  for (let c = 0; c < 5; c++) {
    const x = st.w * (0.08 + 0.84 * ((c * 0.29 + r() * 0.1) % 1))
    const len = st.h * (0.2 + r() * 0.35)
    for (let y = -10; y < len; y += 13 * u) {
      const vertical = Math.round(y / (13 * u)) % 2 === 0
      g.beginPath()
      g.ellipse(x, y, (vertical ? 4 : 7) * u, (vertical ? 9 : 4) * u, 0, 0, Math.PI * 2)
      g.strokeStyle = '#0a0505'
      g.lineWidth = 3.4 * u
      g.stroke()
      g.beginPath()
      g.ellipse(x, y, (vertical ? 4 : 7) * u, (vertical ? 9 : 4) * u, 0, 0.2, Math.PI - 0.2)
      g.strokeStyle = 'rgba(194,65,12,.55)'
      g.lineWidth = 1.2 * u
      g.stroke()
    }
    // Gancho no fim.
    g.beginPath()
    g.arc(x + 6 * u, len + 6 * u, 9 * u, Math.PI, Math.PI * 2.6)
    g.strokeStyle = '#0a0505'
    g.lineWidth = 5 * u
    g.stroke()
  }
}

export function makeForgeArt(st: EmberStage, geo: ForgeGeo, tex: EmberTex, r: () => number): { back: Sprite; chains: Sprite } {
  return {
    back: makeSprite(0, 0, st.w, st.h, 0.5, (g) => paintWalls(g, st, geo, tex, r)),
    chains: makeSprite(0, -20, st.w, st.h * 0.65, 0.6, (g) => paintChains(g, st, r))
  }
}
