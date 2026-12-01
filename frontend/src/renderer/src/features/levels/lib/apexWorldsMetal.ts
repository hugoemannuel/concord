import { makeShell, drawShell } from './apexShell'
import { band, bloom, cloud, drawPiece, dust, makePiece, paintLater, shafts, type Piece } from './apexPaint'
import { worldPiece, type World, type WorldKit } from './apexWorld'
import { rng, sparkle, starPath } from './sceneKit'

/**
 * Os dois primeiros mundos da travessia: o 10 (prata), uma chuva de moedas
 * girando sobre um monte de moedas sob feixes frios, e o 20 (ouro), um mar de
 * luz dourada com ondas de choque correndo no chão.
 */

/** Moeda de prata em relevo (raio 1 na peça). */
function paintCoin(g: CanvasRenderingContext2D): void {
  const face = g.createLinearGradient(-1, -1, 1, 1)
  face.addColorStop(0, '#ffffff')
  face.addColorStop(0.35, '#d5dce6')
  face.addColorStop(0.7, '#7d8896')
  face.addColorStop(1, '#3b4250')
  g.fillStyle = '#2c323c'
  g.beginPath()
  g.arc(0, 0, 0.98, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = face
  g.beginPath()
  g.arc(-0.03, -0.03, 0.9, 0, Math.PI * 2)
  g.fill()
  g.strokeStyle = 'rgba(255,255,255,.55)'
  g.lineWidth = 0.07
  g.beginPath()
  g.arc(0, 0, 0.72, 0, Math.PI * 2)
  g.stroke()
  g.fillStyle = 'rgba(40,46,56,.55)'
  g.beginPath()
  starPath(g, 0.05, 0.06, 0.46, -Math.PI / 2)
  g.fill()
  g.fillStyle = 'rgba(255,255,255,.8)'
  g.beginPath()
  starPath(g, 0, 0, 0.46, -Math.PI / 2)
  g.fill()
}

const COIN_SHADES = ['#4b5361', '#7d8896', '#aab3c0', '#d5dce6', '#f4f7fb']

/** O monte de moedas no chão (de trás para a frente). */
function coinHeap(g: CanvasRenderingContext2D, r: () => number, w: number, h: number, m: number): void {
  const heap: number[][] = []
  for (let i = 0; i < 280; i++) {
    const x = (r() - 0.5) * w
    const top = h / 2 - m * 0.06 - m * 0.22 * Math.exp(-((x / (w * 0.3)) ** 2))
    heap.push([x, top + r() ** 0.7 * (h / 2 - top + m * 0.02), m * (0.016 + 0.014 * r()), r()])
  }
  heap.sort((a, b) => a[1] - b[1])
  for (const [x, y, rx, k] of heap) {
    const ry = rx * (0.28 + 0.22 * k)
    g.fillStyle = '#1d222a'
    g.beginPath()
    g.ellipse(x, y + ry * 0.45, rx, ry, 0, 0, Math.PI * 2)
    g.fill()
    const lit = Math.min(4, Math.floor((1 - (y + h / 2) / h) * 3 + k * 2.2))
    g.fillStyle = COIN_SHADES[lit]
    g.beginPath()
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
    g.fill()
    g.strokeStyle = 'rgba(255,255,255,.45)'
    g.lineWidth = rx * 0.12
    g.beginPath()
    g.ellipse(x, y, rx * 0.7, ry * 0.7, 0, Math.PI * 1.1, Math.PI * 1.9)
    g.stroke()
  }
}

function paintSilver(g: CanvasRenderingContext2D, k: WorldKit): void {
  const { w, h, m } = k.box
  band(g, 0, -h / 2, 0, h / 2, [[0, '#04060a'], [0.45, '#1a2230'], [1, '#06080c']], [-w / 2, -h / 2, w, h])
  bloom(g, 0, -h * 0.1, m * 0.8, [
    [0, 'rgba(235,242,255,.62)'],
    [0.3, 'rgba(150,165,190,.2)'],
    [1, 'rgba(150,165,190,0)']
  ])
  shafts(g, k.seed, 0, -h * 0.62, h * 1.35, Math.PI / 2, 1.2, 34, '#e6edf7', 0.1)
  cloud(g, k.tile, w, h, 0.35, m / 520, 'soft-light')
  coinHeap(g, rng(k.seed + 1), w, h, m)
  dust(g, k.seed + 2, w, h * 0.85, 80, ['#ffffff', '#c9d1dc'], m * 0.006, 0.8)
}

export function makeSilverWorld(k: WorldKit, coins: number): World {
  const bg = worldPiece(k.box)
  paintLater(k.bakery, k.by, bg, (g) => paintSilver(g, k))
  const coin: Piece = makePiece(2, 2, 72)
  paintLater(k.bakery, k.by, coin, paintCoin)
  const { w, h, m } = k.box
  const list = Array.from({ length: coins }, () => ({
    x: (k.r() - 0.5) * w * 0.95,
    off: k.r() * h,
    v: (0.5 + k.r() * 0.6) * (h / 1000),
    spin: 0.008 + k.r() * 0.012,
    phase: k.r() * 6.3,
    tilt: (k.r() - 0.5) * 0.8,
    size: m * (0.028 + k.r() * 0.03)
  }))
  return {
    bg,
    live: (ctx, t) => {
      for (const c of list) {
        const y = ((t * c.v + c.off) % (h * 1.1)) - h * 0.55
        const flip = Math.cos(c.phase + t * c.spin)
        const x = c.x + Math.sin(t * 0.002 + c.phase) * m * 0.02
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(c.tilt)
        ctx.scale(Math.max(0.14, Math.abs(flip)), 1)
        drawPiece(ctx, coin, c.size)
        ctx.restore()
        if (flip > 0.9) sparkle(ctx, x - c.size * 0.3, y - c.size * 0.3, c.size * 1.4, '#ffffff', 0.9)
      }
    }
  }
}

function paintGold(g: CanvasRenderingContext2D, k: WorldKit): void {
  const { w, h, m } = k.box
  const hy = h * 0.12
  band(g, 0, -h / 2, 0, h / 2, [[0, '#0d0600'], [0.5, '#3a2204'], [0.6, '#6b4207'], [1, '#100700']], [-w / 2, -h / 2, w, h])
  g.save()
  g.scale(1, 0.22)
  bloom(g, 0, hy / 0.22, w * 0.62, [[0, 'rgba(255,224,138,.9)'], [0.4, 'rgba(245,197,66,.3)'], [1, 'rgba(245,197,66,0)']])
  g.restore()
  bloom(g, 0, -h * 0.02, m * 0.5, [
    [0, 'rgba(255,250,228,1)'],
    [0.1, 'rgba(255,214,107,.6)'],
    [0.45, 'rgba(245,197,66,.12)'],
    [1, 'rgba(245,197,66,0)']
  ])
  shafts(g, k.seed, 0, -h * 0.02, m * 1.3, 0, Math.PI * 2, 52, '#ffd66b', 0.05)
  const r = rng(k.seed + 3)
  g.globalCompositeOperation = 'lighter'
  g.strokeStyle = '#ffe08a'
  for (let i = 0; i < 60; i++) {
    const rad = m * (0.08 + r() ** 0.8 * 1.1)
    const a0 = r() * Math.PI * 2
    g.globalAlpha = 0.05 + 0.25 * (1 - rad / (m * 1.2)) * r()
    g.lineWidth = 1 + r() * 3
    g.beginPath()
    g.ellipse(0, hy, rad, rad * 0.2, 0, a0, a0 + 0.4 + r() * 1.6)
    g.stroke()
  }
  g.globalAlpha = 1
  g.globalCompositeOperation = 'source-over'
  cloud(g, k.tile, w, h, 0.3, m / 440, 'soft-light')
  dust(g, k.seed + 4, w, h, 90, ['#fff1b8', '#f5c542'], m * 0.006, 0.9)
  vignette(g, w, h, 'rgba(20,10,0,.85)')
}

/** Escurece as bordas (profundidade). */
function vignette(g: CanvasRenderingContext2D, w: number, h: number, color: string): void {
  g.save()
  g.scale(w / h, 1)
  bloom(g, 0, 0, h * 0.75, [[0.45, 'rgba(0,0,0,0)'], [1, color]])
  g.restore()
}

export function makeGoldWorld(k: WorldKit): World {
  const bg = worldPiece(k.box)
  paintLater(k.bakery, k.by, bg, (g) => paintGold(g, k))
  const shell = makeShell(k.bakery, k.by, k.seed + 9, '#f5c542')
  const { h, m } = k.box
  return {
    bg,
    live: (ctx, t) => {
      ctx.globalCompositeOperation = 'lighter'
      for (let i = 0; i < 3; i++) {
        const u = (t / 560 + i / 3) % 1
        drawShell(ctx, shell, 0, h * 0.12, m * (0.06 + 0.9 * u), i * 2.1, (1 - u) ** 1.4, 0.24)
        drawShell(ctx, shell, 0, -h * 0.02, m * (0.04 + 0.5 * u), i * 1.3 + t * 0.001, (1 - u) ** 2 * 0.6)
      }
      ctx.globalCompositeOperation = 'source-over'
    }
  }
}
