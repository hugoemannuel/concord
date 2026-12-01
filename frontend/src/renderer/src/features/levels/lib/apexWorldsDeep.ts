import { colossusPath, dragonBodyPath, wingBones, wingPath } from './apexCreatures'
import { band, bloom, cloud, drawPiece, dust, makePiece, paintLater, shafts, type Piece } from './apexPaint'
import { worldPiece, type World, type WorldKit } from './apexWorld'
import { drawGlow, easeOut, prog, rng } from './sceneKit'

/**
 * Mundos 50 e 60 da travessia: o geodo (cristais de ametista apontando de
 * todas as bordas para o centro, onde o colosso de cristal se levanta com os
 * olhos acesos) e o vulcão em erupção, com rios de lava e o dragão batendo as
 * asas contra a coluna de fogo.
 */

/** Um prisma de cristal da base (bx, by) até a ponta, com duas faces e aresta acesa. */
function crystal(
  g: CanvasRenderingContext2D,
  bx: number,
  by: number,
  dir: number,
  len: number,
  wide: number,
  shade: number
): void {
  const dx = Math.cos(dir)
  const dy = Math.sin(dir)
  const nx = -dy * wide
  const ny = dx * wide
  const tx = bx + dx * len
  const ty = by + dy * len
  const sx = dx * len * 0.78
  const sy = dy * len * 0.78
  const mx = bx + dx * len * 0.12
  const my = by + dy * len * 0.12
  const dark = g.createLinearGradient(bx, by, tx, ty)
  dark.addColorStop(0, '#12041f')
  dark.addColorStop(1, shade > 0.5 ? '#7e22ce' : '#4c1d95')
  g.fillStyle = dark
  g.beginPath()
  g.moveTo(bx - nx, by - ny)
  g.lineTo(bx - nx + sx, by - ny + sy)
  g.lineTo(tx, ty)
  g.lineTo(mx, my)
  g.closePath()
  g.fill()
  const lit = g.createLinearGradient(bx, by, tx, ty)
  lit.addColorStop(0, '#3b0f66')
  lit.addColorStop(0.7, '#a855f7')
  lit.addColorStop(1, '#f0dcff')
  g.fillStyle = lit
  g.beginPath()
  g.moveTo(mx, my)
  g.lineTo(tx, ty)
  g.lineTo(bx + nx + sx, by + ny + sy)
  g.lineTo(bx + nx, by + ny)
  g.closePath()
  g.fill()
  g.strokeStyle = 'rgba(240,220,255,.55)'
  g.lineWidth = Math.max(0.6, wide * 0.06)
  g.beginPath()
  g.moveTo(mx, my)
  g.lineTo(tx, ty)
  g.lineTo(bx + nx + sx, by + ny + sy)
  g.stroke()
}

function paintGeode(g: CanvasRenderingContext2D, k: WorldKit): void {
  const { w, h, m } = k.box
  const r = rng(k.seed)
  g.fillStyle = '#07020f'
  g.fillRect(-w / 2, -h / 2, w, h)
  bloom(g, 0, 0, m * 0.95, [[0, '#6d28d9'], [0.3, '#2e1065'], [1, 'rgba(7,2,15,0)']])
  const list: number[][] = []
  for (let i = 0; i < 110; i++) {
    const a = r() * Math.PI * 2
    list.push([a, m * (0.1 + 0.42 * r() ** 1.6), r()])
  }
  list.sort((a, b) => b[1] - a[1])
  for (const [a, len, s] of list) {
    const bx = Math.cos(a) * w * 0.62
    const by = Math.sin(a) * h * 0.62
    const dir = Math.atan2(-by, -bx) + (s - 0.5) * 0.6
    crystal(g, bx, by, dir, len * 1.25, len * (0.14 + 0.1 * s), s)
  }
  cloud(g, k.tile, w, h, 0.35, m / 420, 'soft-light')
  dust(g, k.seed + 1, w, h, 70, ['#f0dcff', '#c084fc'], m * 0.007, 0.9)
}

function paintColossus(g: CanvasRenderingContext2D, H: number, seed: number): void {
  const r = rng(seed)
  g.shadowColor = '#c084fc'
  g.shadowBlur = H * 0.05
  g.fillStyle = '#12051d'
  colossusPath(g, H)
  g.fill()
  g.shadowBlur = 0
  // Veios acesos rachando o cristal.
  g.globalCompositeOperation = 'source-atop'
  g.strokeStyle = '#e9b8ff'
  g.lineCap = 'round'
  for (let i = 0; i < 22; i++) {
    let x = (r() - 0.5) * H * 0.6
    let y = (r() - 0.6) * H * 0.7
    g.globalAlpha = 0.25 + r() * 0.5
    g.lineWidth = H * (0.003 + r() * 0.006)
    g.beginPath()
    g.moveTo(x, y)
    for (let s = 0; s < 5; s++) {
      x += (r() - 0.5) * H * 0.09
      y += (r() - 0.3) * H * 0.07
      g.lineTo(x, y)
    }
    g.stroke()
  }
  const rim = g.createLinearGradient(0, -H * 0.5, 0, H * 0.5)
  rim.addColorStop(0, 'rgba(240,220,255,.35)')
  rim.addColorStop(0.4, 'rgba(192,132,252,0)')
  g.globalAlpha = 1
  g.fillStyle = rim
  g.fillRect(-H, -H, H * 2, H * 2)
  g.globalCompositeOperation = 'source-over'
}

export function makeGeodeWorld(k: WorldKit): World {
  const bg = worldPiece(k.box)
  paintLater(k.bakery, k.by, bg, (g) => paintGeode(g, k))
  const { h, m } = k.box
  const H = m * 0.78
  const giant = makePiece(H * 1.1, H * 1.15, 440)
  paintLater(k.bakery, k.by, giant, (g) => paintColossus(g, H, k.seed + 3))
  return {
    bg,
    live: (ctx, t) => {
      const rise = easeOut(prog(t - k.by, -250, 700))
      const y = h * 0.12 + (1 - rise) * m * 0.3
      ctx.save()
      ctx.translate(0, y)
      drawPiece(ctx, giant)
      ctx.globalCompositeOperation = 'lighter'
      const eye = 0.7 + 0.3 * Math.sin(t * 0.018)
      for (const s of [-1, 1]) drawGlow(ctx, '#f5d0fe', s * H * 0.035, -H * 0.43, m * 0.04, eye * rise)
      ctx.restore()
      ctx.globalCompositeOperation = 'source-over'
    }
  }
}

function paintVolcano(g: CanvasRenderingContext2D, k: WorldKit): void {
  const { w, h, m } = k.box
  const r = rng(k.seed)
  band(g, 0, -h / 2, 0, h / 2, [[0, '#0a0102'], [0.35, '#2c0605'], [0.55, '#8a2208'], [0.62, '#ff7a24'], [0.7, '#2a0503'], [1, '#080101']], [-w / 2, -h / 2, w, h])
  bloom(g, 0, h * 0.02, m * 0.75, [[0, 'rgba(255,243,196,.95)'], [0.12, 'rgba(255,138,31,.7)'], [0.45, 'rgba(185,28,28,.25)'], [1, 'rgba(185,28,28,0)']])
  shafts(g, k.seed + 1, 0, h * 0.04, m * 1.1, -Math.PI / 2, 1.0, 22, '#ffb347', 0.12)
  cloud(g, k.tile, w, h, 0.85, m / 360, 'multiply')
  // O cone, com a borda da cratera acesa pela lava.
  const cone = g.createLinearGradient(0, h * 0.05, 0, h / 2)
  cone.addColorStop(0, '#5a1206')
  cone.addColorStop(0.25, '#1a0402')
  cone.addColorStop(1, '#050000')
  g.fillStyle = cone
  g.beginPath()
  g.moveTo(-w * 0.75, h / 2)
  const rim = [-0.14, -0.1, -0.06, -0.02, 0.03, 0.07, 0.11, 0.15]
  for (const x of rim) g.lineTo(x * w, h * (0.06 + 0.03 * r()) + Math.abs(x) * h * 0.4)
  g.lineTo(w * 0.75, h / 2)
  g.closePath()
  g.fill()
  // Rios de lava descendo as encostas.
  g.globalCompositeOperation = 'lighter'
  g.lineCap = 'round'
  for (let i = 0; i < 9; i++) {
    let x = (r() - 0.5) * w * 0.2
    let y = h * 0.1
    const lean = x > 0 ? 1 : -1
    g.strokeStyle = i % 3 ? '#ff6a1f' : '#ffd27a'
    g.lineWidth = m * (0.004 + r() * 0.006)
    g.globalAlpha = 0.6 + r() * 0.4
    g.beginPath()
    g.moveTo(x, y)
    while (y < h / 2) {
      x += lean * m * (0.02 + r() * 0.05)
      y += m * (0.03 + r() * 0.03)
      g.lineTo(x, y)
    }
    g.stroke()
  }
  g.globalAlpha = 1
  for (let i = 0; i < 70; i++) {
    const a = -Math.PI / 2 + (r() - 0.5) * 1.1
    const d = m * r() ** 0.7 * 0.38
    drawGlow(g, i % 4 ? '#ff7a24' : '#fff3c4', Math.cos(a) * d * 0.6, h * 0.08 + Math.sin(a) * d, m * (0.01 + 0.03 * r()), 0.3 + 0.5 * r())
  }
  g.globalCompositeOperation = 'source-over'
  dust(g, k.seed + 2, w, h, 60, ['#ffb347', '#f87171'], m * 0.006, 0.9)
}

function paintDragonBody(g: CanvasRenderingContext2D, S: number): void {
  g.shadowColor = '#ff5a1f'
  g.shadowBlur = S * 0.05
  g.fillStyle = '#100101'
  dragonBodyPath(g, S)
  g.fill()
}

function paintWing(g: CanvasRenderingContext2D, S: number): void {
  g.shadowColor = '#ff5a1f'
  g.shadowBlur = S * 0.04
  g.fillStyle = '#1a0303'
  wingPath(g, S)
  g.fill()
  g.shadowBlur = 0
  const glow = g.createRadialGradient(S * 0.6, S * 0.1, 0, S * 0.6, S * 0.1, S * 0.6)
  glow.addColorStop(0, 'rgba(255,90,31,.35)')
  glow.addColorStop(1, 'rgba(255,90,31,0)')
  g.globalCompositeOperation = 'source-atop'
  g.fillStyle = glow
  g.fillRect(-S, -S, S * 2.2, S * 2)
  g.globalCompositeOperation = 'source-over'
  g.strokeStyle = '#0a0000'
  g.lineWidth = S * 0.018
  g.lineCap = 'round'
  wingBones(g, S)
  g.stroke()
}

function wing(ctx: CanvasRenderingContext2D, p: Piece, x: number, side: number, flap: number): void {
  ctx.save()
  ctx.translate(x, 0)
  ctx.scale(side, 1)
  ctx.rotate(flap)
  ctx.scale(1, 0.8 + 0.2 * Math.cos(flap * 2))
  drawPiece(ctx, p)
  ctx.restore()
}

export function makeVolcanoWorld(k: WorldKit): World {
  const bg = worldPiece(k.box)
  paintLater(k.bakery, k.by, bg, (g) => paintVolcano(g, k))
  const { w, h, m } = k.box
  const S = m * 0.36
  const body = makePiece(S * 1.8, S * 0.9, 520)
  paintLater(k.bakery, k.by, body, (g) => paintDragonBody(g, S))
  const wingP = makePiece(S * 2.1, S * 1.1, 520)
  paintLater(k.bakery, k.by, wingP, (g) => paintWing(g, S))
  return {
    bg,
    live: (ctx, t) => {
      const life = t - k.by
      const flap = Math.sin(t * 0.011) * 0.5
      ctx.save()
      ctx.translate(-w * 0.08 + prog(life, -300, 1000) * w * 0.16, -h * 0.1 - Math.sin(t * 0.011) * m * 0.02)
      ctx.rotate(-0.08)
      ctx.globalAlpha = 0.85
      wing(ctx, wingP, -S * 0.02, -1, -flap * 0.8)
      ctx.globalAlpha = 1
      drawPiece(ctx, body)
      wing(ctx, wingP, S * 0.05, 1, -flap)
      ctx.restore()
      ctx.globalCompositeOperation = 'lighter'
      for (let i = 0; i < 7; i++) {
        const u = ((t + i * 173) % 900) / 900
        const vx = (i - 3) * m * 0.12
        drawGlow(ctx, '#ffb347', vx * u, h * 0.06 - m * 0.55 * u + m * 0.7 * u * u, m * 0.02, (1 - u) * easeOut(prog(life, -200, 200)))
      }
      ctx.globalCompositeOperation = 'source-over'
    }
  }
}
