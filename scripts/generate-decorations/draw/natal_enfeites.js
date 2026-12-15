// Peças comuns das molduras de Natal: ramo de pinheiro, frutinhas, azevinho,
// bola de enfeite, guizo e brilho. Tudo desenhado em coordenadas do canvas 240.
import { CX, CY, TAU, star4 } from './core.js'

export const CONTORNO = '#2a0a0a'
const AGULHAS = ['#14532d', '#166534', '#15803d', '#22c55e']

/** Pontos de um arco do círculo central (ângulos em radianos, sentido horário). */
export function arcPoints(radius, from, to, step = 2) {
  const n = Math.max(2, Math.ceil((Math.abs(to - from) * radius) / step))
  const pts = []
  for (let i = 0; i <= n; i++) {
    const a = from + ((to - from) * i) / n
    pts.push([CX + Math.cos(a) * radius, CY + Math.sin(a) * radius])
  }
  return pts
}

export function strokePolyline(ctx, pts, closed = false) {
  ctx.beginPath()
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
  if (closed) ctx.closePath()
  ctx.stroke()
}

/** Agulhas de pinheiro dos dois lados de um eixo, em camadas do escuro ao claro. */
export function drawPineBranch(ctx, pts, rng, { width = 22, density = 1 } = {}) {
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  // Base escura contínua: a silhueta continua sólida em 28 px
  ctx.strokeStyle = '#052e16'
  ctx.lineWidth = width * 0.78
  strokePolyline(ctx, pts)
  const half = width / 2
  for (let layer = 0; layer < AGULHAS.length; layer++) {
    ctx.strokeStyle = AGULHAS[layer]
    ctx.lineWidth = layer === 3 ? 1.3 : 1.9
    const reach = half * (1 - layer * 0.14)
    ctx.beginPath()
    for (let i = 1; i < pts.length; i++) {
      if (rng() > density * (layer === 3 ? 0.42 : 0.86)) continue
      const [x0, y0] = pts[i - 1]
      const [x1, y1] = pts[i]
      const dir = Math.atan2(y1 - y0, x1 - x0)
      const side = rng() < 0.5 ? -1 : 1
      const a = dir + side * (0.7 + rng() * 0.55)
      const len = reach * (0.7 + rng() * 0.45)
      const off = (rng() - 0.5) * half * 0.5
      const sx = x0 - Math.sin(dir) * off
      const sy = y0 + Math.cos(dir) * off
      ctx.moveTo(sx, sy)
      ctx.lineTo(sx + Math.cos(a) * len, sy + Math.sin(a) * len)
    }
    ctx.stroke()
  }
  ctx.restore()
}

/** Frutinha vermelha brilhante com contorno. */
export function drawBerry(ctx, x, y, r, color = '#dc2626') {
  ctx.save()
  ctx.fillStyle = CONTORNO
  ctx.beginPath()
  ctx.arc(x, y, r + 1.2, 0, TAU)
  ctx.fill()
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r)
  g.addColorStop(0, '#fecaca')
  g.addColorStop(0.35, color)
  g.addColorStop(1, '#7f1d1d')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.85)'
  ctx.beginPath()
  ctx.arc(x - r * 0.38, y - r * 0.38, r * 0.26, 0, TAU)
  ctx.fill()
  ctx.restore()
}

/** Folha de azevinho com bordas em ponta e nervura clara. */
export function drawHollyLeaf(ctx, x, y, len, rot) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  const w = len * 0.36
  ctx.beginPath()
  ctx.moveTo(0, 0)
  const spikes = 3
  for (let i = 1; i <= spikes; i++) {
    const u = i / (spikes + 1)
    const bulge = Math.sin(u * Math.PI) * w
    ctx.quadraticCurveTo(len * (u - 0.12), -bulge * 0.55, len * u, -bulge * 1.15)
  }
  ctx.quadraticCurveTo(len * 0.9, -w * 0.3, len, 0)
  for (let i = spikes; i >= 1; i--) {
    const u = i / (spikes + 1)
    const bulge = Math.sin(u * Math.PI) * w
    ctx.quadraticCurveTo(len * (u + 0.12), bulge * 0.55, len * u, bulge * 1.15)
  }
  ctx.quadraticCurveTo(len * 0.1, w * 0.3, 0, 0)
  ctx.closePath()
  const g = ctx.createLinearGradient(0, -w, 0, w)
  g.addColorStop(0, '#4ade80')
  g.addColorStop(0.45, '#16a34a')
  g.addColorStop(1, '#14532d')
  ctx.fillStyle = g
  ctx.strokeStyle = '#052e16'
  ctx.lineWidth = 2
  ctx.lineJoin = 'round'
  ctx.stroke()
  ctx.fill()
  ctx.strokeStyle = 'rgba(220,252,231,0.7)'
  ctx.lineWidth = 1.1
  ctx.beginPath()
  ctx.moveTo(len * 0.08, 0)
  ctx.lineTo(len * 0.86, 0)
  ctx.stroke()
  ctx.restore()
}

/** Raminho de azevinho: duas folhas e três frutinhas. */
export function drawHollySprig(ctx, x, y, size, rot) {
  drawHollyLeaf(ctx, x, y, size, rot - 0.55)
  drawHollyLeaf(ctx, x, y, size, rot + Math.PI + 0.55)
  const r = size * 0.17
  drawBerry(ctx, x - r * 1.05, y + r * 0.2, r)
  drawBerry(ctx, x + r * 1.05, y + r * 0.25, r)
  drawBerry(ctx, x, y - r * 0.95, r)
}

/** Bola de enfeite metálica com tampinha, argola e reflexo. */
export function drawOrnament(ctx, x, y, r, base, dark, { band = '' } = {}) {
  ctx.save()
  ctx.translate(x, y)
  // Tampinha dourada com argola
  ctx.strokeStyle = CONTORNO
  ctx.lineWidth = 3.2
  ctx.beginPath()
  ctx.arc(0, -r - 4.5, 3, Math.PI, 0)
  ctx.stroke()
  ctx.strokeStyle = '#facc15'
  ctx.lineWidth = 1.4
  ctx.stroke()
  ctx.fillStyle = CONTORNO
  ctx.beginPath()
  ctx.roundRect(-r * 0.36 - 1.2, -r - 5.2, r * 0.72 + 2.4, 7.4, 2)
  ctx.fill()
  const cap = ctx.createLinearGradient(-r * 0.36, 0, r * 0.36, 0)
  cap.addColorStop(0, '#a16207')
  cap.addColorStop(0.4, '#fef08a')
  cap.addColorStop(1, '#a16207')
  ctx.fillStyle = cap
  ctx.beginPath()
  ctx.roundRect(-r * 0.36, -r - 4, r * 0.72, 5, 1.5)
  ctx.fill()
  // Esfera
  ctx.fillStyle = CONTORNO
  ctx.beginPath()
  ctx.arc(0, 0, r + 1.6, 0, TAU)
  ctx.fill()
  const g = ctx.createRadialGradient(-r * 0.38, -r * 0.42, r * 0.08, 0, 0, r * 1.05)
  g.addColorStop(0, '#ffffff')
  g.addColorStop(0.18, base)
  g.addColorStop(0.7, base)
  g.addColorStop(1, dark)
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, TAU)
  ctx.fill()
  if (band) {
    ctx.save()
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, TAU)
    ctx.clip()
    ctx.beginPath()
    ctx.ellipse(0, r * 0.08, r * 1.1, r * 0.34, 0, 0, Math.PI)
    ctx.strokeStyle = CONTORNO
    ctx.lineWidth = r * 0.36
    ctx.stroke()
    ctx.strokeStyle = band
    ctx.lineWidth = r * 0.24
    ctx.stroke()
    ctx.restore()
  }
  // Reflexo da janela e brilho de borda
  ctx.fillStyle = 'rgba(255,255,255,0.78)'
  ctx.beginPath()
  ctx.ellipse(-r * 0.4, -r * 0.42, r * 0.22, r * 0.13, -0.7, 0, TAU)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.78, 0.25, 1.25)
  ctx.stroke()
  ctx.restore()
}

/** Guizo dourado com fenda, anel do meio e argola. */
export function drawJingleBell(ctx, x, y, r, swing = 0) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(swing)
  ctx.translate(0, r + 3)
  ctx.strokeStyle = '#451a03'
  ctx.lineWidth = 3.4
  ctx.beginPath()
  ctx.arc(0, -r - 1.5, 3.2, Math.PI * 0.9, Math.PI * 2.1)
  ctx.stroke()
  ctx.strokeStyle = '#facc15'
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.fillStyle = '#451a03'
  ctx.beginPath()
  ctx.arc(0, 0, r + 1.8, 0, TAU)
  ctx.fill()
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.1, 0, 0, r * 1.05)
  g.addColorStop(0, '#fefce8')
  g.addColorStop(0.3, '#fcd34d')
  g.addColorStop(0.75, '#f59e0b')
  g.addColorStop(1, '#92400e')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, TAU)
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,53,15,0.75)'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.ellipse(0, -r * 0.12, r * 0.98, r * 0.3, 0, 0, Math.PI)
  ctx.stroke()
  ctx.fillStyle = '#451a03'
  ctx.beginPath()
  ctx.arc(-r * 0.32, r * 0.42, r * 0.17, 0, TAU)
  ctx.arc(r * 0.32, r * 0.42, r * 0.17, 0, TAU)
  ctx.fill()
  ctx.fillRect(-r * 0.32, r * 0.36, r * 0.64, r * 0.13)
  ctx.fillStyle = 'rgba(255,255,255,0.85)'
  ctx.beginPath()
  ctx.ellipse(-r * 0.38, -r * 0.42, r * 0.2, r * 0.12, -0.6, 0, TAU)
  ctx.fill()
  ctx.restore()
}

/** Cintilar curto: estrela de 4 pontas que acende e apaga no ciclo. */
export function twinkle(ctx, x, y, r, phase, offset = 0, color = '#ffffff') {
  const k = Math.max(0, Math.sin(phase + offset)) ** 3
  if (k < 0.08) return
  const size = r * (0.45 + 0.55 * k)
  star4(ctx, x, y, size * 1.35, 0, 'rgba(255,255,255,0.35)', k)
  star4(ctx, x, y, size, 0, color, 0.35 + 0.65 * k)
}

function bowLoopPath(ctx, side, w, h) {
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.bezierCurveTo(side * w * 0.3, -h * 1.05, side * w * 1.05, -h * 0.95, side * w, -h * 0.1)
  ctx.bezierCurveTo(side * w * 0.98, h * 0.55, side * w * 0.35, h * 0.5, 0, 0)
  ctx.closePath()
}

function bowTailPath(ctx, side, len) {
  ctx.beginPath()
  ctx.moveTo(-side * 3, 2)
  ctx.lineTo(side * len * 0.42, len)
  ctx.lineTo(side * len * 0.52, len * 0.8)
  ctx.lineTo(side * len * 0.7, len * 0.98)
  ctx.lineTo(side * 7, 0)
  ctx.closePath()
}

/** Laço de fita com duas alças, nó e pontas em V. palette = [claro, base, escuro]. */
export function drawBow(ctx, x, y, size, palette, { outline = CONTORNO, tail = 0.95 } = {}) {
  const [light, base, dark] = palette
  const w = size
  const h = size * 0.74
  ctx.save()
  ctx.translate(x, y)
  ctx.lineJoin = 'round'
  for (const side of [-1, 1]) {
    bowTailPath(ctx, side, size * tail)
    ctx.fillStyle = dark
    ctx.fill()
    ctx.strokeStyle = outline
    ctx.lineWidth = 2.4
    ctx.stroke()
  }
  for (const side of [-1, 1]) {
    bowLoopPath(ctx, side, w, h)
    const g = ctx.createLinearGradient(0, -h, side * w, h * 0.4)
    g.addColorStop(0, light)
    g.addColorStop(0.45, base)
    g.addColorStop(1, dark)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = outline
    ctx.lineWidth = 2.6
    ctx.stroke()
    // Abertura interna da alça (a fita dobrando para dentro) e reflexo
    ctx.save()
    ctx.translate(side * w * 0.12, h * 0.02)
    ctx.scale(0.56, 0.5)
    bowLoopPath(ctx, side, w, h)
    ctx.restore()
    ctx.fillStyle = 'rgba(40,10,0,0.32)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'
    ctx.lineWidth = 1.6
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(side * w * 0.22, -h * 0.55)
    ctx.quadraticCurveTo(side * w * 0.6, -h * 0.9, side * w * 0.86, -h * 0.4)
    ctx.stroke()
  }
  ctx.fillStyle = outline
  ctx.beginPath()
  ctx.roundRect(-w * 0.24 - 1.3, -h * 0.42 - 1.3, w * 0.48 + 2.6, h * 0.84 + 2.6, 4)
  ctx.fill()
  const k = ctx.createLinearGradient(0, -h * 0.42, 0, h * 0.42)
  k.addColorStop(0, light)
  k.addColorStop(0.5, base)
  k.addColorStop(1, dark)
  ctx.fillStyle = k
  ctx.beginPath()
  ctx.roundRect(-w * 0.24, -h * 0.42, w * 0.48, h * 0.84, 3.5)
  ctx.fill()
  ctx.restore()
}
