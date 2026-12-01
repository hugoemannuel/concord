import { leviathanEye, leviathanPath } from './apexCreatures'
import { band, bloom, cloud, drawPiece, dust, makePiece, paintLater, shafts } from './apexPaint'
import { worldPiece, type World, type WorldKit } from './apexWorld'
import { drawGlow, easeOut, prog, rng } from './sceneKit'

/**
 * Mundos 30 e 40 da travessia: a selva de cipós (camadas em paralaxe, feixes
 * verdes atravessando a copa, vagalumes, cipós da frente balançando) e a
 * parede do tsunami com o leviatã nadando dentro dela, contra o céu de
 * tempestade.
 */

const VINES = ['#0f5a3b', '#073523', '#01120a']

/** Folha grande e pontuda com nervura, da base (x, y) na direção `a`. */
function leaf(g: CanvasRenderingContext2D, x: number, y: number, a: number, len: number, color: string): void {
  const tx = x + Math.cos(a) * len
  const ty = y + Math.sin(a) * len
  const nx = -Math.sin(a) * len * 0.32
  const ny = Math.cos(a) * len * 0.32
  const mx = (x + tx) / 2
  const my = (y + ty) / 2
  g.fillStyle = color
  g.beginPath()
  g.moveTo(x, y)
  g.quadraticCurveTo(mx + nx, my + ny, tx, ty)
  g.quadraticCurveTo(mx - nx, my - ny, x, y)
  g.fill()
  g.strokeStyle = 'rgba(52,211,153,.18)'
  g.lineWidth = len * 0.015
  g.beginPath()
  g.moveTo(x, y)
  g.lineTo(tx, ty)
  g.stroke()
}

/** Um cipó pendurado de (x0, y0) com folhas alternadas. */
function vine(
  g: CanvasRenderingContext2D,
  r: () => number,
  x0: number,
  y0: number,
  len: number,
  width: number,
  leaf: number
): void {
  const sway = (r() - 0.5) * 0.5
  const c1x = x0 + sway * len
  const c2x = x0 - sway * len * 0.6
  const x3 = x0 + sway * len * 0.3
  g.lineWidth = width
  g.beginPath()
  g.moveTo(x0, y0)
  g.bezierCurveTo(c1x, y0 + len * 0.35, c2x, y0 + len * 0.75, x3, y0 + len)
  g.stroke()
  const n = Math.floor(len / (leaf * 1.6))
  for (let i = 1; i <= n; i++) {
    const u = i / (n + 1)
    const v = 1 - u
    const x = v * v * v * x0 + 3 * v * v * u * c1x + 3 * v * u * u * c2x + u * u * u * x3
    const y = y0 + len * (3 * v * v * u * 0.35 + 3 * v * u * u * 0.75 + u * u * u)
    const a = Math.PI / 2 + (i % 2 ? 1 : -1) * (0.7 + r() * 0.5)
    const s = leaf * (0.6 + r() * 0.6)
    g.beginPath()
    g.ellipse(x + Math.cos(a) * s, y + Math.sin(a) * s, s, s * 0.4, a, 0, Math.PI * 2)
    g.fill()
  }
}

function vineLayer(g: CanvasRenderingContext2D, r: () => number, k: WorldKit, layer: number): void {
  const { w, h, m } = k.box
  const count = [18, 12, 8][layer]
  g.strokeStyle = g.fillStyle = VINES[layer]
  for (let i = 0; i < count; i++) {
    const side = layer === 2 ? (i % 2 ? 1 : -1) * (0.28 + r() * 0.24) : r() - 0.5
    vine(g, r, side * w, -h / 2 - 10, h * (0.3 + r() * 0.75), m * 0.004 * (1 + layer * 1.8), m * (0.012 + layer * 0.012))
  }
}

function paintJungle(g: CanvasRenderingContext2D, k: WorldKit): void {
  const { w, h, m } = k.box
  const r = rng(k.seed)
  band(g, 0, -h / 2, 0, h / 2, [[0, '#010d07'], [0.42, '#0d4229'], [0.72, '#06281a'], [1, '#010805']], [-w / 2, -h / 2, w, h])
  bloom(g, 0, -h * 0.12, m * 0.75, [
    [0, 'rgba(222,255,196,.75)'],
    [0.25, 'rgba(52,211,153,.25)'],
    [1, 'rgba(52,211,153,0)']
  ])
  shafts(g, k.seed + 1, w * 0.06, -h * 0.62, h * 1.4, Math.PI / 2 + 0.1, 0.9, 30, '#e2ffb8', 0.15)
  vineLayer(g, r, k, 0)
  bloom(g, 0, h * 0.25, m * 0.9, [[0, 'rgba(190,255,220,.16)'], [1, 'rgba(190,255,220,0)']])
  vineLayer(g, r, k, 1)
  cloud(g, k.tile, w, h, 0.45, m / 460, 'soft-light')
  // Folhas grandes nos cantos de baixo.
  for (let i = 0; i < 18; i++) {
    const s = i % 2 ? 1 : -1
    const a = -Math.PI / 2 + s * (0.25 + r() * 1.0)
    leaf(g, s * w * (0.3 + r() * 0.2), h / 2 + m * 0.02, a, m * (0.14 + r() * 0.14), i % 3 ? '#021108' : '#04200f')
  }
  dust(g, k.seed + 2, w, h * 0.9, 60, ['#eaff8a', '#bef264'], m * 0.007, 0.9)
}

function paintFrontVines(g: CanvasRenderingContext2D, k: WorldKit): void {
  const r = rng(k.seed + 5)
  g.strokeStyle = g.fillStyle = VINES[2]
  const { w, h, m } = k.box
  for (let i = 0; i < 6; i++) {
    const side = (i % 2 ? 1 : -1) * (0.3 + r() * 0.2)
    vine(g, r, side * w, -h / 2 - 10, h * (0.6 + r() * 0.5), m * 0.014, m * 0.04)
  }
}

export function makeJungleWorld(k: WorldKit): World {
  const bg = worldPiece(k.box)
  paintLater(k.bakery, k.by, bg, (g) => paintJungle(g, k))
  const front = makePiece(k.box.w, k.box.h, 480)
  paintLater(k.bakery, k.by, front, (g) => paintFrontVines(g, k))
  const { w, h, m } = k.box
  const r = rng(k.seed + 7)
  const flies = Array.from({ length: 14 }, () => [(r() - 0.5) * w * 0.8, (r() - 0.3) * h * 0.7, r() * 6])
  return {
    bg,
    live: (ctx, t) => {
      ctx.save()
      ctx.translate(0, -h / 2)
      ctx.transform(1, 0, Math.sin(t * 0.004) * 0.06, 1, 0, 0)
      ctx.translate(0, h / 2)
      drawPiece(ctx, front)
      ctx.restore()
      ctx.globalCompositeOperation = 'lighter'
      for (const [x, y, p] of flies) {
        drawGlow(ctx, '#eaff8a', x + Math.sin(t * 0.003 + p) * m * 0.03, y, m * 0.018, 0.5 + 0.5 * Math.sin(t * 0.012 + p))
      }
      ctx.globalCompositeOperation = 'source-over'
    }
  }
}

/** A parede da onda: sobe da esquerda, crista no alto e desce à direita. */
function wavePath(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.beginPath()
  g.moveTo(-w / 2, h / 2)
  g.lineTo(-w / 2, h * 0.2)
  g.quadraticCurveTo(-w * 0.42, h * 0.02, -w * 0.33, -h * 0.04)
  g.bezierCurveTo(-w * 0.3, -h * 0.26, -w * 0.12, -h * 0.44, w * 0.08, -h * 0.38)
  g.bezierCurveTo(w * 0.28, -h * 0.33, w * 0.4, -h * 0.22, w / 2, -h * 0.16)
  g.lineTo(w / 2, h / 2)
  g.closePath()
}

/** A língua da onda dobrando por cima do tubo escuro, com spray. */
function lip(g: CanvasRenderingContext2D, w: number, h: number, m: number, r: () => number): void {
  bloom(g, -w * 0.3, -h * 0.12, m * 0.22, [[0, 'rgba(1,6,20,.85)'], [1, 'rgba(1,6,20,0)']])
  const water = g.createLinearGradient(-w * 0.4, -h * 0.42, -w * 0.3, -h * 0.1)
  water.addColorStop(0, 'rgba(225,242,255,.95)')
  water.addColorStop(0.5, 'rgba(96,165,250,.9)')
  water.addColorStop(1, 'rgba(29,78,216,.85)')
  g.fillStyle = water
  g.beginPath()
  g.moveTo(-w * 0.08, -h * 0.43)
  g.bezierCurveTo(-w * 0.28, -h * 0.47, -w * 0.46, -h * 0.36, -w * 0.43, -h * 0.13)
  g.quadraticCurveTo(-w * 0.4, -h * 0.06, -w * 0.36, -h * 0.12)
  g.bezierCurveTo(-w * 0.38, -h * 0.28, -w * 0.25, -h * 0.36, -w * 0.12, -h * 0.36)
  g.closePath()
  g.fill()
  for (let i = 0; i < 90; i++) {
    const u = r()
    const x = -w * (0.1 + 0.34 * u)
    const y = -h * (0.44 - 0.3 * u * u) - r() * m * 0.08
    drawGlow(g, '#ffffff', x, y, m * (0.006 + r() * 0.022), 0.2 + r() * 0.5)
  }
}

function paintTide(g: CanvasRenderingContext2D, k: WorldKit): void {
  const { w, h, m } = k.box
  band(g, 0, -h / 2, 0, h / 2, [[0, '#01030a'], [0.35, '#0b1d45'], [0.6, '#123a7a'], [1, '#020a1e']], [-w / 2, -h / 2, w, h])
  bloom(g, w * 0.3, -h * 0.42, m * 0.7, [[0, 'rgba(156,198,255,.5)'], [1, 'rgba(156,198,255,0)']])
  cloud(g, k.tile, w, h, 0.75, m / 380, 'multiply')
  // Relâmpago parado no céu (o clarão anima por cima).
  const r = rng(k.seed)
  g.strokeStyle = '#e8f3ff'
  g.lineWidth = m * 0.004
  g.beginPath()
  let x = w * 0.34
  let y = -h / 2
  g.moveTo(x, y)
  while (y < -h * 0.2) {
    x += (r() - 0.55) * m * 0.06
    y += m * (0.02 + r() * 0.03)
    g.lineTo(x, y)
  }
  g.stroke()
  const wall = g.createLinearGradient(0, -h * 0.42, 0, h / 2)
  wall.addColorStop(0, 'rgba(200,232,255,.92)')
  wall.addColorStop(0.07, 'rgba(96,165,250,.9)')
  wall.addColorStop(0.3, 'rgba(29,78,216,.95)')
  wall.addColorStop(0.65, '#0b2357')
  wall.addColorStop(1, '#010614')
  g.fillStyle = wall
  wavePath(g, w, h)
  g.fill()
  // Luz atravessando a água e espuma escorrendo pela face.
  g.save()
  wavePath(g, w, h)
  g.clip()
  shafts(g, k.seed + 1, w * 0.1, -h * 0.5, h * 1.2, Math.PI / 2 + 0.25, 0.8, 26, '#bfe6ff', 0.07)
  cloud(g, k.tile, w, h, 0.5, m / 300, 'soft-light')
  g.strokeStyle = '#e0f2ff'
  for (let i = 0; i < 46; i++) {
    const fx = (r() - 0.5) * w
    g.globalAlpha = 0.05 + r() * 0.14
    g.lineWidth = 1 + r() * 2.5
    g.beginPath()
    g.moveTo(fx, -h * 0.4)
    g.quadraticCurveTo(fx + m * 0.05, 0, fx - m * 0.04, h * 0.5)
    g.stroke()
  }
  g.restore()
  lip(g, w, h, m, r)
  // Espuma na crista.
  for (let i = 0; i < 160; i++) {
    const u = r()
    const cx = -w * 0.33 + u * w * 0.75
    const cy = -h * 0.04 - Math.sin(Math.min(1, u * 1.3) * Math.PI * 0.9) * h * 0.36 + (r() - 0.5) * m * 0.03
    drawGlow(g, '#ffffff', cx, cy, m * (0.008 + r() * 0.03), 0.25 + r() * 0.4)
  }
}

function paintLeviathan(g: CanvasRenderingContext2D, L: number): void {
  g.shadowColor = '#7cc4ff'
  g.shadowBlur = L * 0.04
  g.fillStyle = '#020817'
  leviathanPath(g, L, 0.6)
  g.fill()
  g.shadowBlur = 0
  const rim = g.createLinearGradient(0, -L * 0.2, 0, L * 0.1)
  rim.addColorStop(0, 'rgba(160,210,255,.55)')
  rim.addColorStop(0.5, 'rgba(60,120,220,.12)')
  rim.addColorStop(1, 'rgba(2,8,23,0)')
  g.globalCompositeOperation = 'source-atop'
  g.fillStyle = rim
  g.fillRect(-L, -L, L * 2, L * 2)
  g.globalCompositeOperation = 'source-over'
}

export function makeTideWorld(k: WorldKit): World {
  const bg = worldPiece(k.box)
  paintLater(k.bakery, k.by, bg, (g) => paintTide(g, k))
  const { w, h, m } = k.box
  const L = m * 1.05
  const beast = makePiece(L * 1.15, L * 0.5, 620)
  paintLater(k.bakery, k.by, beast, (g) => paintLeviathan(g, L))
  const eye = { x: 0, y: 0 }
  leviathanEye(L, 0.6, eye)
  return {
    bg,
    live: (ctx, t) => {
      const life = t - k.by
      const x = w * 0.18 - easeOut(prog(life, -300, 900)) * w * 0.22
      const y = h * 0.1 + Math.sin(t * 0.004) * m * 0.02
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(-0.12 + Math.sin(t * 0.003) * 0.05)
      drawPiece(ctx, beast)
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'lighter'
      drawGlow(ctx, '#e0fbff', eye.x, eye.y, m * 0.03, 0.8 + 0.2 * Math.sin(t * 0.02))
      ctx.restore()
      const bolt = Math.max(0, Math.sin(t * 0.009) - 0.86) * 6
      drawGlow(ctx, '#cfe5ff', w * 0.3, -h * 0.35, m * 0.7, bolt * 0.5)
      ctx.globalCompositeOperation = 'source-over'
    }
  }
}
