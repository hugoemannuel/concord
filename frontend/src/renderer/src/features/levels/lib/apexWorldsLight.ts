import { SPECTRUM } from './apexPalette'
import { band, bloom, cloud, drawPiece, dust, makePiece, paintLater, shafts, type Piece } from './apexPaint'
import { worldPiece, type World, type WorldKit } from './apexWorld'
import { drawGlow, rng, sparkle } from './sceneKit'

/**
 * Mundos 70, 80 e 90 da travessia: a catedral de luz (naves de pilares acesos
 * fugindo para a rosácea, com o diamante girando e abrindo o arco-íris), o
 * buraco negro (disco de acreção girando e dobrando por cima da sombra) e o
 * céu de galáxias (nebulosa rosa e ouro, a espiral grande girando).
 */

function paintCathedral(g: CanvasRenderingContext2D, k: WorldKit): void {
  const { w, h, m } = k.box
  const r = rng(k.seed)
  const vy = -h * 0.08
  band(g, 0, -h / 2, 0, h / 2, [[0, '#010a10'], [0.48, '#06303d'], [1, '#010608']], [-w / 2, -h / 2, w, h])
  bloom(g, 0, vy, m * 0.42, [[0, 'rgba(240,253,255,.9)'], [0.18, 'rgba(103,232,249,.4)'], [1, 'rgba(103,232,249,0)']])
  g.globalCompositeOperation = 'lighter'
  // Vitral: cacos de cor em volta da rosácea (sem raios iguais).
  for (let i = 0; i < 70; i++) {
    const a = r() * Math.PI * 2
    const d = m * (0.05 + r() * 0.2)
    const s = m * (0.02 + r() * 0.04)
    const x = Math.cos(a) * d
    const y = vy + Math.sin(a) * d
    g.fillStyle = SPECTRUM[i % SPECTRUM.length]
    g.globalAlpha = 0.12 + r() * 0.22
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + Math.cos(a + 0.4) * s, y + Math.sin(a + 0.4) * s)
    g.lineTo(x + Math.cos(a - 0.5) * s * 1.2, y + Math.sin(a - 0.5) * s * 1.2)
    g.closePath()
    g.fill()
  }
  // Pilares de luz e arcos ogivais fugindo para o fundo.
  for (let d = 7; d >= 0; d--) {
    const s = 1 / (1 + d * 0.55)
    const x = w * 0.46 * s
    const pw = w * 0.05 * s
    const top = vy - h * 0.85 * s
    const bottom = vy + h * 0.8 * s
    g.globalAlpha = 0.15 + 0.4 * s
    for (const side of [-1, 1]) {
      const px = side * x
      const col = g.createLinearGradient(px - pw, 0, px + pw, 0)
      col.addColorStop(0, 'rgba(224,252,255,0)')
      col.addColorStop(0.5, 'rgba(224,252,255,.55)')
      col.addColorStop(1, 'rgba(224,252,255,0)')
      g.fillStyle = col
      g.fillRect(px - pw, top, pw * 2, bottom - top)
    }
    g.strokeStyle = '#cffafe'
    g.lineWidth = Math.max(1, 4 * s)
    g.beginPath()
    g.moveTo(-x, top)
    g.quadraticCurveTo(-x * 0.5, top - h * 0.3 * s, 0, top - h * 0.36 * s)
    g.quadraticCurveTo(x * 0.5, top - h * 0.3 * s, x, top)
    g.stroke()
  }
  g.globalAlpha = 1
  shafts(g, k.seed + 1, 0, vy, h * 1.1, Math.PI / 2, 1.5, 30, '#e0fcff', 0.06)
  g.globalCompositeOperation = 'source-over'
  cloud(g, k.tile, w, h, 0.3, m / 500, 'soft-light')
  dust(g, k.seed + 2, w, h, 90, ['#ffffff', '#67e8f9'], m * 0.006, 0.9)
}

/** O diamante lapidado de lado (coroa e pavilhão em facetas). */
function paintDiamond(g: CanvasRenderingContext2D, D: number): void {
  const crown = [-1, -0.62, -0.34, 0, 0.34, 0.62, 1]
  const shades = ['#0e7490', '#67e8f9', '#e0fcff', '#a5f3fc', '#22d3ee', '#cffafe']
  for (let i = 0; i < crown.length - 1; i++) {
    g.fillStyle = shades[i % shades.length]
    g.beginPath()
    g.moveTo(crown[i] * D, -D * 0.05)
    g.lineTo(crown[i] * D * 0.6, -D * 0.42)
    g.lineTo(crown[i + 1] * D * 0.6, -D * 0.42)
    g.lineTo(crown[i + 1] * D, -D * 0.05)
    g.closePath()
    g.fill()
    g.fillStyle = shades[(i + 3) % shades.length]
    g.beginPath()
    g.moveTo(crown[i] * D, -D * 0.05)
    g.lineTo(crown[i + 1] * D, -D * 0.05)
    g.lineTo(0, D * 0.95)
    g.closePath()
    g.fill()
  }
  g.strokeStyle = 'rgba(255,255,255,.8)'
  g.lineWidth = D * 0.02
  g.beginPath()
  g.moveTo(-D, -D * 0.05)
  g.lineTo(-D * 0.6, -D * 0.42)
  g.lineTo(D * 0.6, -D * 0.42)
  g.lineTo(D, -D * 0.05)
  g.lineTo(0, D * 0.95)
  g.closePath()
  g.stroke()
}

export function makeCathedralWorld(k: WorldKit): World {
  const bg = worldPiece(k.box)
  paintLater(k.bakery, k.by, bg, (g) => paintCathedral(g, k))
  const { h, m } = k.box
  const D = m * 0.15
  const gem: Piece = makePiece(D * 2.1, D * 2.1, 260)
  paintLater(k.bakery, k.by, gem, (g) => paintDiamond(g, D))
  const vy = -h * 0.08
  return {
    bg,
    live: (ctx, t) => {
      ctx.globalCompositeOperation = 'lighter'
      // Leque de arco-íris saindo do diamante, girando devagar.
      for (let i = 0; i < SPECTRUM.length; i++) {
        const a = Math.PI / 2 + (i - 3.5) * 0.12 + Math.sin(t * 0.002) * 0.25
        ctx.fillStyle = SPECTRUM[i]
        ctx.globalAlpha = 0.28
        ctx.beginPath()
        ctx.moveTo(0, vy)
        ctx.lineTo(Math.cos(a - 0.05) * h, vy + Math.sin(a - 0.05) * h)
        ctx.lineTo(Math.cos(a + 0.05) * h, vy + Math.sin(a + 0.05) * h)
        ctx.closePath()
        ctx.fill()
      }
      ctx.globalAlpha = 1
      drawGlow(ctx, '#e0fcff', 0, vy, D * 2.4, 0.8)
      ctx.globalCompositeOperation = 'source-over'
      ctx.save()
      ctx.translate(0, vy)
      ctx.scale(0.35 + 0.65 * Math.abs(Math.cos(t * 0.004)), 1)
      drawPiece(ctx, gem)
      ctx.restore()
      sparkle(ctx, D * 0.4, vy - D * 0.3, D * (0.6 + 0.5 * Math.sin(t * 0.02)), '#ffffff', 0.95, t * 0.002)
    }
  }
}

function paintVoid(g: CanvasRenderingContext2D, k: WorldKit): void {
  const { w, h, m } = k.box
  const r = rng(k.seed)
  g.fillStyle = '#020108'
  g.fillRect(-w / 2, -h / 2, w, h)
  const tints = ['rgba(99,102,241,.4)', 'rgba(167,139,250,.3)', 'rgba(49,46,129,.55)']
  for (let i = 0; i < 7; i++) {
    bloom(g, (r() - 0.5) * w, (r() - 0.5) * h, m * (0.3 + r() * 0.4), [[0, tints[i % 3]], [1, 'rgba(20,16,60,0)']])
  }
  cloud(g, k.tile, w, h, 0.8, m / 400, 'multiply')
  dust(g, k.seed + 1, w, h, 320, ['#ffffff', '#e4e8ff', '#a5b4fc'], m * 0.0035, 1)
}

/** Disco de acreção visto de cima (girado e achatado na hora de desenhar). */
function paintDisk(g: CanvasRenderingContext2D, R: number, seed: number): void {
  const r = rng(seed)
  bloom(g, 0, 0, R, [[0.25, 'rgba(255,255,255,0)'], [0.27, 'rgba(255,255,255,.85)'], [0.32, 'rgba(196,181,253,.5)'], [0.55, 'rgba(129,140,248,.28)'], [0.8, 'rgba(109,40,217,.1)'], [1, 'rgba(49,46,129,0)']])
  g.globalCompositeOperation = 'lighter'
  const colors = ['#ffffff', '#e4e8ff', '#a5b4fc', '#818cf8', '#c4b5fd']
  for (let i = 0; i < 320; i++) {
    const k = r() ** 1.4
    const rad = R * (0.27 + 0.7 * k)
    const a = r() * Math.PI * 2
    g.strokeStyle = colors[Math.min(4, Math.floor(k * 5))]
    g.globalAlpha = (0.08 + 0.35 * r()) * (1 - k * 0.7)
    g.lineWidth = R * (0.004 + 0.014 * r())
    g.beginPath()
    g.arc(0, 0, rad, a, a + 0.3 + r() * 1.6)
    g.stroke()
  }
}

export function makeVoidWorld(k: WorldKit): World {
  const bg = worldPiece(k.box)
  paintLater(k.bakery, k.by, bg, (g) => paintVoid(g, k))
  const { m } = k.box
  const R = m * 0.46
  const disk = makePiece(R * 2, R * 2, 480)
  paintLater(k.bakery, k.by, disk, (g) => paintDisk(g, R, k.seed + 2))
  const hole = R * 0.24
  const flat = (ctx: CanvasRenderingContext2D, t: number, squash: number, half: number): void => {
    ctx.save()
    ctx.rotate(-0.2)
    if (half) {
      ctx.beginPath()
      ctx.rect(-R, half > 0 ? 0 : -R, R * 2, R)
      ctx.clip()
    }
    ctx.scale(1, squash)
    ctx.rotate(t * 0.0012)
    drawPiece(ctx, disk)
    ctx.restore()
  }
  return {
    bg,
    live: (ctx, t) => {
      ctx.globalCompositeOperation = 'lighter'
      // A parte de trás do disco, dobrada por cima da sombra pela gravidade.
      ctx.save()
      ctx.scale(0.62, 0.62)
      flat(ctx, -t, 0.95, -1)
      ctx.restore()
      flat(ctx, t, 0.24, -1)
      ctx.globalCompositeOperation = 'source-over'
      ctx.fillStyle = '#000000'
      ctx.beginPath()
      ctx.arc(0, 0, hole, 0, Math.PI * 2)
      ctx.fill()
      ctx.globalCompositeOperation = 'lighter'
      ctx.strokeStyle = '#f5f3ff'
      ctx.lineWidth = Math.max(1, hole * 0.04)
      ctx.globalAlpha = 0.85
      ctx.stroke()
      ctx.globalAlpha = 1
      flat(ctx, t, 0.24, 1)
      ctx.globalCompositeOperation = 'source-over'
    }
  }
}

/** Galáxia espiral de dois braços (dabs de luz em espiral, núcleo dourado). */
export function paintSpiral(g: CanvasRenderingContext2D, R: number, seed: number): void {
  const r = rng(seed)
  g.globalCompositeOperation = 'lighter'
  bloom(g, 0, 0, R * 0.5, [[0, 'rgba(255,250,230,1)'], [0.3, 'rgba(253,230,138,.6)'], [1, 'rgba(253,230,138,0)']])
  const colors = ['#fde68a', '#f9a8d4', '#f472b6', '#c084fc', '#ffffff']
  for (let i = 0; i < 520; i++) {
    const arm = i % 2
    const u = r() ** 0.8
    const a = arm * Math.PI + u * 3.6 + (r() - 0.5) * 0.5 * (1 - u * 0.5)
    const rad = R * (0.08 + 0.9 * u) * (0.9 + r() * 0.2)
    drawGlow(g, colors[Math.min(4, Math.floor(u * 4 + r() * 1.2))], Math.cos(a) * rad, Math.sin(a) * rad, R * (0.015 + 0.05 * r() * (1 - u * 0.6)), 0.15 + 0.45 * r())
  }
  g.globalCompositeOperation = 'source-over'
}

function paintCosmos(g: CanvasRenderingContext2D, k: WorldKit): void {
  const { w, h, m } = k.box
  band(g, 0, -h / 2, 0, h / 2, [[0, '#07030f'], [0.5, '#1f0a33'], [1, '#07020c']], [-w / 2, -h / 2, w, h])
  bloom(g, -w * 0.3, -h * 0.2, m * 0.6, [[0, 'rgba(219,39,119,.55)'], [1, 'rgba(219,39,119,0)']])
  bloom(g, w * 0.25, h * 0.25, m * 0.5, [[0, 'rgba(253,230,138,.35)'], [1, 'rgba(253,230,138,0)']])
  bloom(g, w * 0.2, -h * 0.3, m * 0.55, [[0, 'rgba(124,58,237,.45)'], [1, 'rgba(124,58,237,0)']])
  cloud(g, k.tile, w, h, 0.6, m / 420, 'multiply')
  cloud(g, k.tile, w, h, 0.2, m / 300, 'screen')
  dust(g, k.seed + 1, w, h, 300, ['#ffffff', '#fde68a', '#f9a8d4'], m * 0.004, 1)
  const r = rng(k.seed + 2)
  for (let i = 0; i < 3; i++) {
    g.save()
    g.translate((r() - 0.5) * w * 0.8, (r() - 0.5) * h * 0.8)
    g.rotate(r() * 3)
    g.scale(1, 0.5)
    paintSpiral(g, m * (0.06 + r() * 0.05), k.seed + 10 + i)
    g.restore()
  }
}

export function makeCosmosWorld(k: WorldKit): World {
  const bg = worldPiece(k.box)
  paintLater(k.bakery, k.by, bg, (g) => paintCosmos(g, k))
  const R = k.box.m * 0.48
  const galaxy = makePiece(R * 2, R * 2, 440)
  paintLater(k.bakery, k.by, galaxy, (g) => paintSpiral(g, R, k.seed + 5))
  return {
    bg,
    live: (ctx, t) => {
      ctx.save()
      ctx.rotate(-0.35)
      ctx.scale(1, 0.55)
      ctx.rotate(t * 0.0011)
      ctx.globalCompositeOperation = 'lighter'
      drawPiece(ctx, galaxy)
      ctx.restore()
      ctx.globalCompositeOperation = 'source-over'
    }
  }
}
