import { makeSprite, type Sprite } from './sceneSprite'
import type { TideStage } from './tideStage'

/**
 * Peças pré-desenhadas do fundo do mar (marco 40): a água funda, um raio de
 * luz, a trama das cáusticas (vira padrão repetido), o leito com pedras e
 * algas, e um peixinho luminoso do cardume.
 */

const TAU = Math.PI * 2
const LOW = 0.5
/** Lado do ladrilho das cáusticas (px). */
export const CAUSTIC_TILE = 220

export interface DeepArt {
  deep: Sprite
  ray: Sprite
  caustic: Sprite
  seabed: Sprite
  /** Topo do leito (y). */
  seabedY: number
  fish: Sprite
}

function paintDeep(g: CanvasRenderingContext2D, st: TideStage): void {
  const water = g.createLinearGradient(0, 0, 0, st.h)
  water.addColorStop(0, '#3d8bff')
  water.addColorStop(0.1, '#1a5ed6')
  water.addColorStop(0.42, '#0b2f86')
  water.addColorStop(0.78, '#041446')
  water.addColorStop(1, '#010824')
  g.fillStyle = water
  g.fillRect(0, 0, st.w, st.h)
  const edge = g.createRadialGradient(st.cx, st.ny, st.reach * 0.25, st.cx, st.ny, st.reach)
  edge.addColorStop(0, 'rgba(1,6,26,0)')
  edge.addColorStop(1, 'rgba(1,6,26,.7)')
  g.fillStyle = edge
  g.fillRect(0, 0, st.w, st.h)
}

/** Raio de luz descendo da superfície (largura 1, altura 1, alarga para baixo). */
function paintRay(g: CanvasRenderingContext2D): void {
  const fall = g.createLinearGradient(0, 0, 0, 1)
  fall.addColorStop(0, 'rgba(200,228,255,.75)')
  fall.addColorStop(0.5, 'rgba(150,200,255,.22)')
  fall.addColorStop(1, 'rgba(120,180,255,0)')
  g.fillStyle = fall
  g.beginPath()
  g.moveTo(-0.22, 0)
  g.lineTo(0.22, 0)
  g.lineTo(0.5, 1)
  g.lineTo(-0.5, 1)
  g.closePath()
  g.fill()
}

/** Ondulação que fecha no ladrilho (períodos inteiros), para o padrão não ter costura. */
function wavyLine(
  g: CanvasRenderingContext2D,
  base: number,
  amp: number,
  k1: number,
  k2: number,
  ph: number,
  vertical: boolean
): void {
  const T = CAUSTIC_TILE
  for (let s = 0; s <= T; s += 5) {
    const off =
      base +
      amp * Math.sin((TAU * k1 * s) / T + ph) +
      amp * 0.5 * Math.sin((TAU * k2 * s) / T + ph * 1.7)
    if (vertical) {
      if (s === 0) g.moveTo(off, s)
      else g.lineTo(off, s)
    } else if (s === 0) g.moveTo(s, off)
    else g.lineTo(s, off)
  }
}

/** A trama de luz das cáusticas: linhas onduladas nos dois sentidos, com brilho. */
function paintCaustic(g: CanvasRenderingContext2D, r: () => number): void {
  const T = CAUSTIC_TILE
  const lines: number[] = []
  for (let i = 0; i < 5; i++)
    lines.push(
      (i / 5) * T + r() * 12,
      8 + r() * 10,
      1 + Math.floor(r() * 2),
      2 + Math.floor(r() * 3),
      r() * TAU
    )
  g.lineCap = 'round'
  g.lineJoin = 'round'
  for (const [width, alpha] of [
    [7, 0.12],
    [2.2, 0.55]
  ]) {
    g.lineWidth = width
    g.strokeStyle = `rgba(210,235,255,${alpha})`
    g.beginPath()
    for (let i = 0; i < lines.length; i += 5) {
      for (const shift of [-T, 0, T]) {
        wavyLine(g, lines[i] + shift, lines[i + 1], lines[i + 2], lines[i + 3], lines[i + 4], false)
        wavyLine(
          g,
          lines[i] + shift,
          lines[i + 1],
          lines[i + 3],
          lines[i + 2],
          lines[i + 4] + 1,
          true
        )
      }
    }
    g.stroke()
  }
}

/** Leito: pedras escuras com a borda acesa e algas finas. */
function paintSeabed(
  g: CanvasRenderingContext2D,
  st: TideStage,
  top: number,
  r: () => number
): void {
  const rocks = Math.max(4, Math.round(st.w / (170 * st.unit)))
  g.beginPath()
  g.moveTo(0, st.h)
  g.lineTo(0, top + (st.h - top) * 0.5)
  for (let i = 0; i < rocks; i++) {
    const x0 = (i / rocks) * st.w
    const x1 = ((i + 1) / rocks) * st.w
    const peak = top + (st.h - top) * (0.05 + r() * 0.45)
    g.bezierCurveTo(
      x0 + (x1 - x0) * 0.2,
      peak,
      x0 + (x1 - x0) * 0.7,
      peak,
      x1,
      top + (st.h - top) * (0.4 + r() * 0.3)
    )
  }
  g.lineTo(st.w, st.h)
  g.closePath()
  g.fillStyle = '#020a24'
  g.fill()
  g.strokeStyle = 'rgba(90,150,240,.35)'
  g.lineWidth = 2 * st.unit
  g.stroke()
  g.strokeStyle = '#03143a'
  g.lineCap = 'round'
  const kelp = Math.round(st.w / (60 * st.unit))
  for (let i = 0; i < kelp; i++) {
    const x = r() * st.w
    const tall = (st.h - top) * (0.6 + r() * 1.1)
    g.lineWidth = (3 + r() * 5) * st.unit
    g.beginPath()
    g.moveTo(x, st.h)
    g.bezierCurveTo(
      x + 30 * st.unit,
      st.h - tall * 0.35,
      x - 30 * st.unit,
      st.h - tall * 0.7,
      x + 10 * st.unit,
      st.h - tall
    )
    g.stroke()
  }
}

/** Peixinho luminoso, de -0,75 (cauda) a 0,5 (focinho), virado para +x. */
function paintFish(g: CanvasRenderingContext2D): void {
  const body = g.createLinearGradient(0, -0.2, 0, 0.2)
  body.addColorStop(0, '#f2f9ff')
  body.addColorStop(0.5, '#9fd0ff')
  body.addColorStop(1, '#3b82f6')
  g.fillStyle = body
  g.beginPath()
  g.moveTo(0.5, 0)
  g.bezierCurveTo(0.3, -0.22, -0.2, -0.2, -0.45, 0)
  g.bezierCurveTo(-0.2, 0.2, 0.3, 0.22, 0.5, 0)
  g.fill()
  g.beginPath()
  g.moveTo(-0.4, 0)
  g.lineTo(-0.75, -0.2)
  g.lineTo(-0.66, 0)
  g.lineTo(-0.75, 0.2)
  g.closePath()
  g.fill()
}

export function makeDeepArt(st: TideStage, r: () => number): DeepArt {
  const seabedY = st.h * 0.8
  return {
    deep: makeSprite(0, 0, st.w, st.h, LOW, (g) => paintDeep(g, st)),
    ray: makeSprite(-0.5, 0, 1, 1, 96, paintRay),
    caustic: makeSprite(0, 0, CAUSTIC_TILE, CAUSTIC_TILE, 1, (g) => paintCaustic(g, r)),
    seabed: makeSprite(0, seabedY - st.h * 0.16, st.w, st.h - seabedY + st.h * 0.16, LOW, (g) =>
      paintSeabed(g, st, seabedY, r)
    ),
    seabedY,
    fish: makeSprite(-0.8, -0.26, 1.35, 0.52, 48, paintFish)
  }
}
