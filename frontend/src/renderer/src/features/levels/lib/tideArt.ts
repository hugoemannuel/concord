import { makeSprite, type Sprite } from './sceneSprite'
import type { TideStage } from './tideStage'

/**
 * Peças pré-desenhadas do presságio e da quebra (marco 40): céu e mar
 * noturnos, nuvens (escuras e acesas pelo relâmpago), chuva, a parede de
 * espuma, gotas na lente e bolhas. Tudo em canvas escondidos, uma vez só;
 * as telas cheias em meia resolução (são degradês suaves).
 */

const TAU = Math.PI * 2
const LOW = 0.5

export interface TideArt {
  night: Sprite
  clouds: Sprite
  cloudsLit: Sprite
  rain: Sprite
  foam: Sprite
  /** Altura da espuma (passa da tela: a borda de baixo é recortada). */
  foamH: number
  drop: Sprite
  bubble: Sprite
}

interface Blob {
  x: number
  y: number
  rx: number
  ry: number
}

function paintNight(g: CanvasRenderingContext2D, st: TideStage): void {
  const sky = g.createLinearGradient(0, 0, 0, st.horizon)
  sky.addColorStop(0, '#01030b')
  sky.addColorStop(0.65, '#06122d')
  sky.addColorStop(1, '#173a78')
  g.fillStyle = sky
  g.fillRect(0, 0, st.w, st.horizon)
  const sea = g.createLinearGradient(0, st.horizon, 0, st.h)
  sea.addColorStop(0, '#0d2b62')
  sea.addColorStop(0.25, '#061736')
  sea.addColorStop(1, '#01050f')
  g.fillStyle = sea
  g.fillRect(0, st.horizon, st.w, st.h - st.horizon)
  // Brilho fino na linha do horizonte.
  const line = g.createRadialGradient(st.cx, st.horizon, 0, st.cx, st.horizon, st.w * 0.6)
  line.addColorStop(0, 'rgba(120,170,255,.45)')
  line.addColorStop(1, 'rgba(120,170,255,0)')
  g.fillStyle = line
  g.fillRect(0, st.horizon - 2 * st.unit, st.w, 4 * st.unit)
}

function paintClouds(g: CanvasRenderingContext2D, blobs: Blob[], tone: string, edge: string): void {
  for (const b of blobs) {
    const grad = g.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.rx)
    grad.addColorStop(0, tone)
    grad.addColorStop(1, edge)
    g.save()
    g.translate(b.x, b.y)
    g.scale(1, b.ry / b.rx)
    g.translate(-b.x, -b.y)
    g.fillStyle = grad
    g.beginPath()
    g.arc(b.x, b.y, b.rx, 0, TAU)
    g.fill()
    g.restore()
  }
}

function paintRain(g: CanvasRenderingContext2D, st: TideStage, r: () => number): void {
  const n = Math.min(260, Math.round((st.w * st.h) / 5200))
  g.strokeStyle = 'rgba(170,205,255,.32)'
  g.lineWidth = 1.2
  g.lineCap = 'round'
  g.beginPath()
  for (let i = 0; i < n; i++) {
    const x = r() * (st.w + st.h * 0.3 + 60)
    const y = r() * st.h
    const len = (16 + r() * 30) * st.unit
    g.moveTo(x, y)
    g.lineTo(x - len * 0.28, y + len)
  }
  g.stroke()
}

/** Textura da espuma: manchas fundas suaves, bolhinhas em anel e água caindo em riscos. */
function paintFoamTexture(
  g: CanvasRenderingContext2D,
  st: TideStage,
  foamH: number,
  r: () => number
): void {
  for (let i = 0; i < 16; i++) {
    const x = r() * st.w
    const y = r() * foamH
    const rad = (90 + r() * 170) * st.unit
    const deep = g.createRadialGradient(x, y, 0, x, y, rad)
    deep.addColorStop(0, 'rgba(37,99,235,.38)')
    deep.addColorStop(1, 'rgba(37,99,235,0)')
    g.fillStyle = deep
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2)
  }
  const bubbles = Math.round((st.w * foamH) / 2600)
  g.strokeStyle = 'rgba(60,120,215,.5)'
  g.lineWidth = 1.3 * st.unit
  g.beginPath()
  for (let i = 0; i < bubbles; i++) {
    const x = r() * st.w
    const y = r() * foamH
    const rad = (2 + r() * 8) * st.unit
    g.moveTo(x + rad, y)
    g.arc(x, y, rad, 0, TAU)
  }
  g.stroke()
  g.lineCap = 'round'
  for (const [color, width] of [
    ['rgba(70,130,225,.32)', 3],
    ['rgba(255,255,255,.85)', 2]
  ] as const) {
    g.strokeStyle = color
    g.lineWidth = width * st.unit
    g.beginPath()
    for (let i = 0; i < bubbles / 5; i++) {
      const x = r() * st.w
      const y = r() * foamH
      const len = (30 + r() * 90) * st.unit
      g.moveTo(x, y)
      g.quadraticCurveTo(x + len * 0.25, y + len * 0.5, x + len * 0.1, y + len)
    }
    g.stroke()
  }
}

/** Parede de água branca com bolhas e a borda de baixo recortada (cai sobre a tela). */
function paintFoam(
  g: CanvasRenderingContext2D,
  st: TideStage,
  foamH: number,
  r: () => number
): void {
  const edge = foamH - st.h
  g.beginPath()
  g.moveTo(0, 0)
  g.lineTo(st.w, 0)
  g.lineTo(st.w, st.h)
  // Dedos de água de larguras diferentes (uns fundos, outros curtos) na borda que cai.
  let x0 = st.w
  let lobes = 0
  while (x0 > 0) {
    const x1 = Math.max(0, x0 - (30 + r() * 120) * st.unit)
    const dip = st.h + edge * (r() < 0.3 ? 0.7 + r() * 0.3 : 0.15 + r() * 0.45)
    const lean = (r() - 0.5) * (x0 - x1) * 0.6
    g.bezierCurveTo(x0 + lean, dip, x1 + lean, dip, x1, st.h + edge * r() * 0.12)
    x0 = x1
    lobes++
  }
  g.closePath()
  const fill = g.createLinearGradient(0, 0, 0, foamH)
  fill.addColorStop(0, '#3f86f0')
  fill.addColorStop(0.28, '#bcd9ff')
  fill.addColorStop(0.6, '#eef6ff')
  fill.addColorStop(0.9, '#dcecff')
  fill.addColorStop(1, '#9fc6fb')
  g.fillStyle = fill
  g.fill()
  g.save()
  g.clip()
  paintFoamTexture(g, st, foamH, r)
  g.restore()
  // Gotas soltas pingando da borda.
  g.fillStyle = 'rgba(225,238,255,.85)'
  g.beginPath()
  for (let i = 0; i < lobes * 3; i++) {
    const x = r() * st.w
    const y = st.h + edge * (0.3 + r() * 0.7)
    const rad = (2 + r() * 5) * st.unit
    g.moveTo(x + rad, y)
    g.arc(x, y, rad, 0, TAU)
  }
  g.fill()
  g.globalAlpha = 1
}

/** Gota parada na "lente": borda escura, brilho em cima, fundo quase transparente. */
function paintDrop(g: CanvasRenderingContext2D): void {
  const body = g.createRadialGradient(0.2, 0.25, 0.1, 0, 0, 1)
  body.addColorStop(0, 'rgba(220,236,255,.08)')
  body.addColorStop(0.75, 'rgba(120,170,240,.18)')
  body.addColorStop(1, 'rgba(10,30,80,.55)')
  g.fillStyle = body
  g.beginPath()
  g.arc(0, 0, 1, 0, TAU)
  g.fill()
  g.strokeStyle = 'rgba(255,255,255,.85)'
  g.lineWidth = 0.16
  g.lineCap = 'round'
  g.beginPath()
  g.arc(0, 0, 0.68, Math.PI * 1.1, Math.PI * 1.45)
  g.stroke()
  g.fillStyle = 'rgba(255,255,255,.6)'
  g.beginPath()
  g.arc(0.38, 0.45, 0.12, 0, TAU)
  g.fill()
}

function paintBubble(g: CanvasRenderingContext2D): void {
  g.fillStyle = 'rgba(170,210,255,.14)'
  g.beginPath()
  g.arc(0, 0, 1, 0, TAU)
  g.fill()
  g.strokeStyle = 'rgba(225,240,255,.85)'
  g.lineWidth = 0.14
  g.stroke()
  g.fillStyle = '#ffffff'
  g.beginPath()
  g.arc(-0.38, -0.38, 0.24, 0, TAU)
  g.fill()
}

function cloudBlobs(st: TideStage, r: () => number): Blob[] {
  const n = Math.max(14, Math.round(st.w / 50))
  return Array.from({ length: n }, () => {
    const rx = st.w * (0.08 + r() * 0.14) + 40
    return {
      x: -st.w * 0.1 + r() * st.w * 1.2,
      y: st.horizon * (0.02 + r() * 0.5) * (r() < 0.3 ? 1.2 : 1),
      rx,
      ry: rx * (0.32 + r() * 0.2)
    }
  })
}

export function makeTideArt(st: TideStage, r: () => number): TideArt {
  const blobs = cloudBlobs(st, r)
  const top = st.horizon * 0.85
  const foamH = st.h * 1.3
  return {
    night: makeSprite(0, 0, st.w, st.h, LOW, (g) => paintNight(g, st)),
    clouds: makeSprite(-st.w * 0.1, 0, st.w * 1.2, top, LOW, (g) =>
      paintClouds(g, blobs, 'rgba(34,54,98,.75)', 'rgba(14,26,56,0)')
    ),
    cloudsLit: makeSprite(-st.w * 0.1, 0, st.w * 1.2, top, LOW, (g) =>
      paintClouds(g, blobs, 'rgba(178,208,255,.9)', 'rgba(90,140,240,0)')
    ),
    rain: makeSprite(0, 0, st.w + st.h * 0.3, st.h, LOW, (g) => paintRain(g, st, r)),
    foam: makeSprite(0, 0, st.w, foamH, LOW, (g) => paintFoam(g, st, foamH, r)),
    foamH,
    drop: makeSprite(-1.05, -1.05, 2.1, 2.1, 28, paintDrop),
    bubble: makeSprite(-1.1, -1.1, 2.2, 2.2, 22, paintBubble)
  }
}
