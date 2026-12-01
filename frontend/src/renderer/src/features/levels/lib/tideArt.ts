import { makeSprite, type Sprite } from './sceneSprite'
import type { TideStage } from './tideStage'

/**
 * Peças pré-desenhadas do presságio e da quebra (marco 40): céu e mar
 * noturnos, duas camadas de nuvens (escuras e acesas pelo relâmpago), chuva,
 * vento, a areia molhada que o mar deixa à mostra, gotas na lente e bolhas. Tudo em canvas escondidos, uma vez só;
 * as telas cheias em meia resolução (são degradês suaves).
 */

const TAU = Math.PI * 2
const LOW = 0.5

export interface TideArt {
  night: Sprite
  clouds: Sprite
  cloudsLit: Sprite
  rain: Sprite
  cloudsFar: Sprite
  wind: Sprite
  sand: Sprite
  /** Topo da faixa de areia (y). */
  sandTop: number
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

/** Riscos de vento no céu: longos, finos, quase horizontais. */
function paintWind(g: CanvasRenderingContext2D, st: TideStage, r: () => number): void {
  g.strokeStyle = 'rgba(200,225,255,.28)'
  g.lineCap = 'round'
  g.lineWidth = 1.1
  g.beginPath()
  for (let i = 0; i < Math.round(st.w / 22); i++) {
    const x = r() * st.w
    const y = r() * st.horizon
    const len = (60 + r() * 160) * st.unit
    g.moveTo(x, y)
    g.quadraticCurveTo(x + len * 0.5, y + 4 * st.unit, x + len, y + 10 * st.unit)
  }
  g.stroke()
}

/** Areia molhada e pedras que o mar deixa à mostra quando recua. */
function paintSand(g: CanvasRenderingContext2D, st: TideStage, top: number, r: () => number): void {
  const sand = g.createLinearGradient(0, top, 0, st.h)
  sand.addColorStop(0, '#16304f')
  sand.addColorStop(0.3, '#0c1d36')
  sand.addColorStop(1, '#040a16')
  g.fillStyle = sand
  g.fillRect(0, top, st.w, st.h - top)
  // Brilho molhado: faixas claras finas, como o céu refletido.
  g.strokeStyle = 'rgba(147,197,253,.22)'
  g.lineWidth = 1.5 * st.unit
  g.beginPath()
  for (let i = 0; i < 14; i++) {
    const y = top + (st.h - top) * r()
    const x = r() * st.w
    g.moveTo(x, y)
    g.lineTo(x + (40 + r() * 140) * st.unit, y)
  }
  g.stroke()
  // Pedras escuras com a borda acesa.
  for (let i = 0; i < Math.max(4, Math.round(st.w / 140)); i++) {
    const x = r() * st.w
    const y = top + (st.h - top) * (0.35 + r() * 0.6)
    const rx = (14 + r() * 40) * st.unit
    g.fillStyle = '#02060f'
    g.beginPath()
    g.ellipse(x, y, rx, rx * 0.45, 0, Math.PI, 0)
    g.lineTo(x + rx, y + rx * 0.15)
    g.lineTo(x - rx, y + rx * 0.15)
    g.fill()
    g.strokeStyle = 'rgba(125,180,255,.45)'
    g.lineWidth = 1.4 * st.unit
    g.beginPath()
    g.ellipse(x, y, rx, rx * 0.45, 0, Math.PI * 1.15, Math.PI * 1.7)
    g.stroke()
  }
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
  const far = cloudBlobs(st, r)
  const top = st.horizon * 0.85
  const sandTop = st.h * 0.8
  return {
    night: makeSprite(0, 0, st.w, st.h, LOW, (g) => paintNight(g, st)),
    clouds: makeSprite(-st.w * 0.1, 0, st.w * 1.2, top, LOW, (g) =>
      paintClouds(g, blobs, 'rgba(34,54,98,.75)', 'rgba(14,26,56,0)')
    ),
    cloudsLit: makeSprite(-st.w * 0.1, 0, st.w * 1.2, top, LOW, (g) =>
      paintClouds(g, blobs, 'rgba(255,241,214,.9)', 'rgba(140,175,255,0)')
    ),
    rain: makeSprite(0, 0, st.w + st.h * 0.3, st.h, LOW, (g) => paintRain(g, st, r)),
    cloudsFar: makeSprite(-st.w * 0.1, 0, st.w * 1.2, top, LOW * 0.6, (g) =>
      paintClouds(g, far, 'rgba(22,38,76,.8)', 'rgba(10,20,46,0)')
    ),
    wind: makeSprite(0, 0, st.w, st.horizon, LOW, (g) => paintWind(g, st, r)),
    sand: makeSprite(0, sandTop, st.w, st.h - sandTop, LOW, (g) => paintSand(g, st, sandTop, r)),
    sandTop,
    drop: makeSprite(-1.05, -1.05, 2.1, 2.1, 28, paintDrop),
    bubble: makeSprite(-1.1, -1.1, 2.2, 2.2, 22, paintBubble)
  }
}
