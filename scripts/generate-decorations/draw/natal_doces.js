// Molduras de Natal em volta do avatar: bengala doce, flocos de neve e laço de presente.
import { CX, CY, TAU, pt, hexToRgba } from './core.js'
import {
  CONTORNO, arcPoints, drawBow, drawHollySprig, strokePolyline, twinkle
} from './natal_enfeites.js'

// ── Faixa listrada ao longo de um caminho ──

/** Caminho com comprimento acumulado e normais, para listras e reflexos. */
function measure(pts, closed = false) {
  const seg = [0]
  for (let i = 1; i < pts.length; i++) {
    seg.push(seg[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  }
  const normals = pts.map((_, i) => {
    const a = pts[Math.max(0, i - 1)]
    const b = pts[Math.min(pts.length - 1, i + 1)]
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    return [-(b[1] - a[1]) / len, (b[0] - a[0]) / len]
  })
  return { pts, seg, normals, closed, total: seg[seg.length - 1] }
}

function pointAt(path, s, off) {
  const { pts, seg, normals, total, closed } = path
  const t = closed ? ((s % total) + total) % total : Math.min(Math.max(s, 0), total)
  let i = 1
  while (i < seg.length - 1 && seg[i] < t) i++
  const u = (t - seg[i - 1]) / (seg[i] - seg[i - 1] || 1)
  const x = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u
  const y = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u
  const [nx, ny] = normals[i]
  return [x + nx * off, y + ny * off]
}

function offsetPts(path, off) {
  return path.pts.map(([x, y], i) => [x + path.normals[i][0] * off, y + path.normals[i][1] * off])
}

/** Listras inclinadas de bala: cada faixa é um paralelogramo entre as bordas. */
function drawStripes(ctx, path, width, period, share, color) {
  const half = width / 2
  const slant = width * 0.55
  ctx.fillStyle = color
  for (let s0 = -slant; s0 < path.total + slant; s0 += period) {
    const s1 = s0 + period * share
    ctx.beginPath()
    for (let s = s0; s <= s1 + 0.01; s += 1.5) {
      const [x, y] = pointAt(path, s - slant / 2, -half)
      if (s === s0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    for (let s = s1; s >= s0 - 0.01; s -= 1.5) {
      const [x, y] = pointAt(path, s + slant / 2, half)
      ctx.lineTo(x, y)
    }
    ctx.closePath()
    ctx.fill()
  }
}

function drawCandyTube(ctx, pts, width, colors, closed) {
  const [red, white] = colors
  const path = measure(pts, closed)
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = CONTORNO
  ctx.lineWidth = width + 4
  strokePolyline(ctx, pts, closed)
  ctx.strokeStyle = white
  ctx.lineWidth = width
  strokePolyline(ctx, pts, closed)
  const period = path.total / Math.round(path.total / 21)
  drawStripes(ctx, path, width, period, 0.42, red)
  // Volume do tubo: sombra na borda de baixo, reflexo na de cima
  ctx.strokeStyle = 'rgba(69,10,10,0.28)'
  ctx.lineWidth = width * 0.28
  strokePolyline(ctx, offsetPts(path, width * 0.36), closed)
  ctx.strokeStyle = 'rgba(255,255,255,0.6)'
  ctx.lineWidth = width * 0.16
  strokePolyline(ctx, offsetPts(path, -width * 0.2), closed)
  ctx.restore()
}

function hookPoints() {
  const pts = []
  pts.push([177, 33])
  for (let i = 0; i <= 24; i++) {
    const a = Math.PI + (i / 24) * Math.PI
    pts.push([199 + Math.cos(a) * 22, 35 + Math.sin(a) * 22])
  }
  for (let y = 37; y <= 54; y += 2) pts.push([221, y])
  return pts
}

export function drawCandyCane(ctx, preset) {
  const colors = preset.colors
  drawCandyTube(ctx, arcPoints(104, 0, TAU, 2), 15, colors, true)
  drawCandyTube(ctx, hookPoints(), 15, colors, false)
  drawHollySprig(ctx, 177, 34, 17, -0.6)
}

// ── Flocos de neve ──

function snowflakeArms(ctx, r) {
  ctx.beginPath()
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6
    const ca = Math.cos(a)
    const sa = Math.sin(a)
    const at = (d, side, len) => {
      const bx = ca * d
      const by = sa * d
      const b = a + side * 0.9
      ctx.moveTo(bx, by)
      ctx.lineTo(bx + Math.cos(b) * len, by + Math.sin(b) * len)
    }
    ctx.moveTo(0, 0)
    ctx.lineTo(ca * r, sa * r)
    for (const side of [-1, 1]) {
      at(r * 0.42, side, r * 0.34)
      at(r * 0.7, side, r * 0.22)
    }
  }
  ctx.stroke()
}

function drawSnowflake(ctx, x, y, r, rot, palette) {
  const [ice, glow, deep] = palette
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = deep
  ctx.lineWidth = r > 12 ? 5 : 4.2
  snowflakeArms(ctx, r)
  ctx.strokeStyle = ice
  ctx.lineWidth = r > 12 ? 2.6 : 2.2
  snowflakeArms(ctx, r)
  ctx.fillStyle = deep
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.24, 0, TAU)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6
    const px = Math.cos(a) * r * 0.17
    const py = Math.sin(a) * r * 0.17
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

export function drawSnowflakes(ctx, preset, phase) {
  const palette = preset.colors
  const [ice, glow] = palette
  // Aro de gelo fino com brilho frio
  ctx.save()
  ctx.strokeStyle = hexToRgba(glow, 0.55)
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.arc(CX, CY, 99, 0, TAU)
  ctx.stroke()
  ctx.strokeStyle = ice
  ctx.lineWidth = 2.2
  ctx.stroke()
  ctx.restore()
  const spin = phase / 6
  for (let k = 0; k < 10; k++) {
    const big = k % 2 === 0
    const a = (k * TAU) / 10 - Math.PI / 2
    const [x, y] = pt(a, big ? 102 : 106)
    drawSnowflake(ctx, x, y, big ? 14.5 : 9.5, (big ? spin : -spin) + k * 0.3, palette)
  }
  for (let k = 0; k < 5; k++) {
    const [x, y] = pt((k * TAU) / 5 - 1.25, 113)
    twinkle(ctx, x, y, 5.5, phase, k * 1.3, '#f0f9ff')
  }
}

// ── Laço de presente ──

export function drawGiftRibbon(ctx, preset, phase) {
  const [red, gold, dark] = preset.colors
  const radius = 104
  ctx.save()
  ctx.lineWidth = 22
  ctx.strokeStyle = CONTORNO
  ctx.beginPath()
  ctx.arc(CX, CY, radius, 0, TAU)
  ctx.stroke()
  const satin = ctx.createRadialGradient(CX, CY, radius - 9, CX, CY, radius + 9)
  satin.addColorStop(0, dark)
  satin.addColorStop(0.42, red)
  satin.addColorStop(0.58, '#f87171')
  satin.addColorStop(1, dark)
  ctx.strokeStyle = satin
  ctx.lineWidth = 18
  ctx.stroke()
  // Bordas douradas da fita e pesponto no meio
  ctx.strokeStyle = gold
  ctx.lineWidth = 2
  for (const off of [-6.6, 6.6]) {
    ctx.beginPath()
    ctx.arc(CX, CY, radius + off, 0, TAU)
    ctx.stroke()
  }
  ctx.setLineDash([4, 3.5])
  ctx.lineWidth = 1.2
  ctx.strokeStyle = hexToRgba(gold, 0.85)
  for (const off of [0]) {
    ctx.beginPath()
    ctx.arc(CX, CY, radius + off, 0, TAU)
    ctx.stroke()
  }
  ctx.setLineDash([])
  // Brilho de cetim correndo pela fita (3 reflexos, giro de 1/3 por ciclo)
  ctx.lineCap = 'round'
  for (let j = 0; j < 3; j++) {
    const a = phase / 3 + (j * TAU) / 3
    for (let k = 0; k < 6; k++) {
      ctx.strokeStyle = `rgba(255,255,255,${0.1 + k * 0.07})`
      ctx.lineWidth = 3.4 - k * 0.3
      ctx.beginPath()
      ctx.arc(CX, CY, radius - 1, a - 0.3 + k * 0.05, a + 0.3 - k * 0.05)
      ctx.stroke()
    }
  }
  ctx.restore()
  drawBow(ctx, CX, 29, 42, ['#fef9c3', gold, '#b45309'], { outline: '#451a03', tail: 0.45 })
  twinkle(ctx, CX - 24, 14, 7, phase, 0.4)
  twinkle(ctx, CX + 28, 30, 5, phase, 3.4)
}
