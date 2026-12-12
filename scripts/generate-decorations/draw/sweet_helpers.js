import { CX, CY, TAU, pt, hexToRgba, glowOrb, star4 } from './core.js'

export function drawSoftRing(ctx, { outerCol, midCol, innerCol, strokeCol = '#18181b', radius = 97, width = 12, glowCol, glowBlur = 12 }) {
  ctx.save()
  if (glowCol) {
    ctx.shadowColor = glowCol
    ctx.shadowBlur = glowBlur
  }
  ctx.strokeStyle = strokeCol
  ctx.lineWidth = width + 3.2
  ctx.beginPath()
  ctx.arc(CX, CY, radius, 0, TAU)
  ctx.stroke()
  ctx.shadowBlur = 0

  const g = ctx.createLinearGradient(CX - radius, CY - radius, CX + radius, CY + radius)
  g.addColorStop(0, outerCol)
  g.addColorStop(0.5, midCol)
  g.addColorStop(1, outerCol)
  ctx.strokeStyle = g
  ctx.lineWidth = width
  ctx.beginPath()
  ctx.arc(CX, CY, radius, 0, TAU)
  ctx.stroke()

  if (innerCol) {
    ctx.strokeStyle = hexToRgba(innerCol, 0.72)
    ctx.lineWidth = Math.max(1.8, width * 0.24)
    ctx.beginPath()
    ctx.arc(CX, CY, radius - width * 0.22, 0, TAU)
    ctx.stroke()
  }
  ctx.restore()
}

export function drawSatinBow(ctx, x, y, s, rot, colMain, colLight, colShade, phase = 0, ribbonTails = false) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.strokeStyle = '#18181b'
  ctx.lineWidth = 1.8 / Math.max(0.7, Math.min(s, 1.3))
  ctx.lineJoin = 'round'

  if (ribbonTails) {
    const wave = Math.sin(phase) * 3.5
    for (const side of [-1, 1]) {
      ctx.fillStyle = colShade
      ctx.beginPath()
      ctx.moveTo(side * 3 * s, 3 * s)
      ctx.quadraticCurveTo(side * (11 * s), 15 * s + wave * side, side * (16 * s), 25 * s + wave)
      ctx.lineTo(side * (9 * s), 21 * s + wave)
      ctx.lineTo(side * (6 * s), 26 * s + wave * side)
      ctx.quadraticCurveTo(side * (4 * s), 13 * s, 0, 4 * s)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
    }
  }

  for (const side of [-1, 1]) {
    const g = ctx.createRadialGradient(side * 9 * s, -3 * s, 1, side * 12 * s, 0, 16 * s)
    g.addColorStop(0, colLight)
    g.addColorStop(0.55, colMain)
    g.addColorStop(1, colShade)
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.bezierCurveTo(side * 12 * s, -15 * s, side * 24 * s, -10 * s, side * 21 * s, 2 * s)
    ctx.bezierCurveTo(side * 19 * s, 12 * s, side * 8 * s, 9 * s, 0, 3 * s)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    ctx.strokeStyle = hexToRgba('#ffffff', 0.45)
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(side * 4 * s, -1 * s)
    ctx.quadraticCurveTo(side * 12 * s, -5 * s, side * 16 * s, -1 * s)
    ctx.stroke()
    ctx.strokeStyle = '#18181b'
    ctx.lineWidth = 1.8 / Math.max(0.7, Math.min(s, 1.3))
  }

  ctx.fillStyle = colMain
  ctx.beginPath()
  ctx.ellipse(0, 0.5 * s, 5.2 * s, 4.8 * s, 0, 0, TAU)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = hexToRgba('#ffffff', 0.55)
  ctx.beginPath()
  ctx.arc(-1.2 * s, -1.2 * s, 1.5 * s, 0, TAU)
  ctx.fill()
  ctx.restore()
}

export function drawCuteFlower(ctx, x, y, r, petalCol, centerCol, rot = 0, outline = '#18181b') {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.strokeStyle = outline
  ctx.lineWidth = 1.4
  for (let i = 0; i < 5; i++) {
    ctx.save()
    ctx.rotate((i * TAU) / 5)
    ctx.fillStyle = petalCol
    ctx.beginPath()
    ctx.ellipse(0, -r * 0.52, r * 0.36, r * 0.46, 0, 0, TAU)
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }
  ctx.fillStyle = centerCol
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.3, 0, TAU)
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

export function drawPearl(ctx, x, y, r, tint = '#fbcfe8') {
  ctx.save()
  ctx.fillStyle = '#334155'
  ctx.beginPath()
  ctx.arc(x, y, r + 1.1, 0, TAU)
  ctx.fill()
  const g = ctx.createRadialGradient(x - r * 0.32, y - r * 0.32, r * 0.1, x, y, r)
  g.addColorStop(0, '#ffffff')
  g.addColorStop(0.6, '#fff7ed')
  g.addColorStop(1, tint)
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.9)'
  ctx.beginPath()
  ctx.arc(x - r * 0.34, y - r * 0.34, r * 0.25, 0, TAU)
  ctx.fill()
  ctx.restore()
}

export function drawFacetedHeart(ctx, x, y, r, rot, colLight, colMid, colDark) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.strokeStyle = '#18181b'
  ctx.lineWidth = 1.6
  ctx.lineJoin = 'round'
  const g = ctx.createLinearGradient(-r, -r, r, r)
  g.addColorStop(0, colLight)
  g.addColorStop(0.55, colMid)
  g.addColorStop(1, colDark)
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.moveTo(0, r * 0.92)
  ctx.bezierCurveTo(-r * 1.18, r * 0.12, -r * 1.1, -r * 0.88, 0, -r * 0.28)
  ctx.bezierCurveTo(r * 1.1, -r * 0.88, r * 1.18, r * 0.12, 0, r * 0.92)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  ctx.fillStyle = hexToRgba('#ffffff', 0.42)
  ctx.beginPath()
  ctx.moveTo(0, -r * 0.15)
  ctx.lineTo(-r * 0.45, -r * 0.38)
  ctx.lineTo(-r * 0.18, r * 0.32)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(-r * 0.36, -r * 0.26, r * 0.12, 0, TAU)
  ctx.fill()
  ctx.restore()
}

export function drawTiara(ctx, cx, cy, s, [cLight, cMid, cDark], gemCol, phase = 0) {
  ctx.save()
  ctx.translate(cx, cy + Math.sin(phase) * 1.2)
  ctx.strokeStyle = '#18181b'
  ctx.lineWidth = 1.6
  ctx.lineJoin = 'round'
  const g = ctx.createLinearGradient(-34 * s, -20 * s, 34 * s, 10 * s)
  g.addColorStop(0, cDark)
  g.addColorStop(0.35, cLight)
  g.addColorStop(0.65, cMid)
  g.addColorStop(1, cDark)
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.moveTo(-36 * s, 8 * s)
  ctx.quadraticCurveTo(-24 * s, -8 * s, -16 * s, 2 * s)
  ctx.quadraticCurveTo(-8 * s, -18 * s, 0, -24 * s)
  ctx.quadraticCurveTo(8 * s, -18 * s, 16 * s, 2 * s)
  ctx.quadraticCurveTo(24 * s, -8 * s, 36 * s, 8 * s)
  ctx.quadraticCurveTo(0, 1 * s, -36 * s, 8 * s)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  for (const [gx, gy, gr] of [[0, -10 * s, 4.4 * s], [-16 * s, -2 * s, 2.8 * s], [16 * s, -2 * s, 2.8 * s]]) {
    ctx.fillStyle = gemCol
    ctx.beginPath()
    ctx.arc(gx, gy, gr, 0, TAU)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(gx - gr * 0.3, gy - gr * 0.3, gr * 0.3, 0, TAU)
    ctx.fill()
  }
  ctx.restore()
}

export function drawStrawberry(ctx, x, y, s, rot) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.strokeStyle = '#18181b'
  ctx.lineWidth = 1.5
  const g = ctx.createRadialGradient(-3 * s, -3 * s, 1, 0, 2 * s, 13 * s)
  g.addColorStop(0, '#fb7185')
  g.addColorStop(0.6, '#e11d48')
  g.addColorStop(1, '#9f1239')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.moveTo(0, 12 * s)
  ctx.bezierCurveTo(-11 * s, 5 * s, -11 * s, -7 * s, 0, -7 * s)
  ctx.bezierCurveTo(11 * s, -7 * s, 11 * s, 5 * s, 0, 12 * s)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  ctx.fillStyle = '#fde047'
  for (const [sx, sy] of [[-4, -2], [3, -2], [-2, 3], [3, 4], [0, 7], [-5, 2]]) {
    ctx.beginPath()
    ctx.ellipse(sx * s, sy * s, 0.9 * s, 1.4 * s, 0, 0, TAU)
    ctx.fill()
  }

  ctx.fillStyle = '#22c55e'
  ctx.beginPath()
  ctx.moveTo(-7 * s, -6 * s)
  ctx.quadraticCurveTo(-3 * s, -12 * s, 0, -8 * s)
  ctx.quadraticCurveTo(3 * s, -12 * s, 7 * s, -6 * s)
  ctx.lineTo(2.5 * s, -4 * s)
  ctx.lineTo(0, -10 * s)
  ctx.lineTo(-2.5 * s, -4 * s)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

export function drawSparkleOrbit(ctx, count, radius, phase, color, size = 6.2) {
  for (let i = 0; i < count; i++) {
    const a = (i * TAU) / count + phase * 0.5
    const r = radius + Math.sin(phase * 2 + i * 1.4) * 3.5
    const [sx, sy] = pt(a, r)
    if (i % 2 === 0) glowOrb(ctx, sx, sy, size, '#ffffff', color, 0.9)
    else star4(ctx, sx, sy, size * 0.85, phase + i, '#ffffff', 0.9)
  }
}
