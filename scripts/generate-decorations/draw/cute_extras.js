import {
  CX, CY, TAU, pt, hexToRgba, drawRing, star4, fluffyCloud, taperedArc
} from './core.js'

export function drawHoodBase(ctx, outerCol, innerCol, thickness = 22, radius = 99) {
  ctx.save()
  ctx.strokeStyle = '#18181b'
  ctx.lineWidth = thickness + 4
  ctx.beginPath()
  ctx.arc(CX, CY, radius, 0, TAU)
  ctx.stroke()
  ctx.strokeStyle = outerCol
  ctx.lineWidth = thickness
  ctx.beginPath()
  ctx.arc(CX, CY, radius, 0, TAU)
  ctx.stroke()
  ctx.strokeStyle = hexToRgba(innerCol, 0.62)
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.arc(CX, CY, radius - thickness * 0.3, 0, TAU)
  ctx.stroke()
  ctx.restore()
}

export function drawCapybara(ctx, preset, phase) {
  const [fur, tangerine, leaf] = preset.colors
  // Borda de madeira quente estilo ofurô termal + água azul-clara suave
  drawRing(ctx, 97, 13, '#78350f', 0.96, 4)
  drawRing(ctx, 97, 6.5, '#b45309', 0.94, 0)
  for (let i = 0; i < 6; i++) {
    const [bx, by] = pt((i * TAU) / 6 + phase * 0.3, 105 + Math.sin(phase + i) * 3)
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.8)'
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.arc(bx, by, 4.2, 0, TAU)
    ctx.stroke()
  }
  for (let i = -1; i <= 1; i++) {
    const wy = 48 - ((phase * 8 + (i + 1) * 5) % 14)
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'
    ctx.lineWidth = 2.4
    ctx.beginPath()
    ctx.arc(CX + i * 32, wy, 4.5, 0, Math.PI)
    ctx.stroke()
  }
  ctx.save()
  ctx.translate(CX, 28)
  ctx.fillStyle = '#451a03'
  ctx.beginPath()
  ctx.ellipse(0, 4, 34, 18, 0, 0, TAU)
  ctx.fill()
  ctx.fillStyle = fur
  ctx.beginPath()
  ctx.ellipse(0, 4, 31, 16, 0, 0, TAU)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(-18, -9, 5.5, 0, TAU)
  ctx.arc(18, -9, 5.5, 0, TAU)
  ctx.fill()
  ctx.strokeStyle = '#292524'
  ctx.lineWidth = 2.4
  ctx.beginPath()
  ctx.moveTo(-14, 2)
  ctx.lineTo(-7, 2)
  ctx.moveTo(7, 2)
  ctx.lineTo(14, 2)
  ctx.stroke()
  ctx.fillStyle = '#451a03'
  ctx.beginPath()
  ctx.ellipse(0, 8, 6, 3.5, 0, 0, TAU)
  ctx.fill()
  ctx.fillStyle = tangerine
  ctx.beginPath()
  ctx.arc(0, -16, 8.5, 0, TAU)
  ctx.fill()
  ctx.fillStyle = leaf
  ctx.beginPath()
  ctx.ellipse(5, -24, 6, 3, -0.4, 0, TAU)
  ctx.fill()
  ctx.restore()
}

export function drawSushi(ctx, preset, phase) {
  const [salmon, orange, rice, nori] = preset.colors
  // Fita pastel suave e brilho delicado em vez de anel rosa grosso
  taperedArc(ctx, 0.25, Math.PI * 0.95, 97, 8, hexToRgba('#86efac', 0.72), '#4ade80', 8)
  taperedArc(ctx, Math.PI + 0.25, Math.PI * 0.95, 97, 8, hexToRgba(salmon, 0.72), salmon, 8)
  ctx.save()
  ctx.translate(CX, 30 + Math.sin(phase) * 1.5)
  ctx.fillStyle = '#09090b'
  ctx.beginPath()
  ctx.ellipse(0, 9, 54, 17, 0, 0, Math.PI)
  ctx.fill()
  ctx.fillStyle = rice
  ctx.beginPath()
  ctx.ellipse(0, 8, 50, 14, 0, 0, Math.PI)
  ctx.fill()
  ctx.fillStyle = '#09090b'
  ctx.beginPath()
  ctx.ellipse(0, -1, 60, 19, 0, Math.PI, TAU)
  ctx.quadraticCurveTo(56, 15, 0, 13)
  ctx.quadraticCurveTo(-56, 15, -60, -1)
  ctx.fill()

  const g = ctx.createLinearGradient(-56, -12, 56, 12)
  g.addColorStop(0, orange)
  g.addColorStop(0.5, salmon)
  g.addColorStop(1, orange)
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.ellipse(0, -1, 57, 17, 0, Math.PI, TAU)
  ctx.quadraticCurveTo(52, 12, 0, 10)
  ctx.quadraticCurveTo(-52, 12, -57, -1)
  ctx.fill()

  ctx.strokeStyle = 'rgba(255,255,255,0.82)'
  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  for (let x = -40; x <= 40; x += 14) {
    ctx.beginPath()
    ctx.moveTo(x - 5, -9)
    ctx.quadraticCurveTo(x + 2, 0, x + 8, 7)
    ctx.stroke()
  }
  ctx.fillStyle = nori
  ctx.beginPath()
  ctx.roundRect(-11, -17, 22, 32, 4)
  ctx.fill()
  ctx.restore()
  for (let i = 0; i < 6; i++) {
    const [sx, sy] = pt((i * TAU) / 6 + phase * 0.4, 106)
    star4(ctx, sx, sy, 6.5, phase + i, '#fde68a', 0.95)
  }
}

export function drawStaticCute(ctx, preset) {
  const [c1, c2, c3] = preset.colors
  if (preset.motif === 'frog') {
    drawRing(ctx, 97, 15, c2, 0.98, 4)
    drawRing(ctx, 97, 10, c1, 0.98, 0)
    for (const side of [-1, 1]) {
      ctx.save()
      ctx.translate(CX + side * 42, 24)
      ctx.fillStyle = c1
      ctx.strokeStyle = '#14532d'
      ctx.lineWidth = 2.4
      ctx.beginPath()
      ctx.arc(0, 0, 18, 0, TAU)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(0, -2, 10, 0, TAU)
      ctx.fill()
      ctx.fillStyle = '#09090b'
      ctx.beginPath()
      ctx.arc(0, -2, 5.5, 0, TAU)
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(-2, -4, 2.2, 0, TAU)
      ctx.fill()
      ctx.fillStyle = c3
      ctx.beginPath()
      ctx.ellipse(side * 14, 12, 7.5, 4.5, 0, 0, TAU)
      ctx.fill()
      ctx.restore()
    }
    return
  }
  if (preset.motif === 'polar_bear') {
    drawHoodBase(ctx, c1, c2, 20, 99)
    for (const side of [-1, 1]) {
      ctx.fillStyle = c1
      ctx.strokeStyle = '#64748b'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(CX + side * 58, 30, 19, 0, TAU)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = c2
      ctx.beginPath()
      ctx.arc(CX + side * 58, 30, 11, 0, TAU)
      ctx.fill()
    }
    ctx.strokeStyle = c3
    ctx.lineWidth = 14
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.arc(CX, CY, 100, Math.PI * 0.25, Math.PI * 0.75)
    ctx.stroke()
    return
  }
  if (preset.motif === 'puppy') {
    drawHoodBase(ctx, c1, c2, 18, 98)
    for (const side of [-1, 1]) {
      ctx.save()
      ctx.translate(CX + side * 72, 44)
      ctx.rotate(side * 0.45)
      ctx.fillStyle = c1
      ctx.strokeStyle = '#451a03'
      ctx.lineWidth = 2.4
      ctx.beginPath()
      ctx.ellipse(0, 12, 17, 30, 0, 0, TAU)
      ctx.fill()
      ctx.stroke()
      ctx.restore()
    }
    ctx.strokeStyle = c3
    ctx.lineWidth = 10
    ctx.beginPath()
    ctx.arc(CX, CY, 99, Math.PI * 0.3, Math.PI * 0.7)
    ctx.stroke()
    ctx.fillStyle = '#fbbf24'
    ctx.strokeStyle = '#451a03'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.roundRect(CX - 14, 214, 28, 11, 5.5)
    ctx.fill()
    ctx.stroke()
    return
  }
  // duck_cloud (Pato na Nuvem com olhos, asinhas, topete e nuvens sombreadas)
  drawRing(ctx, 97, 10, hexToRgba(c3, 0.85), 1, 8)
  fluffyCloud(ctx, CX - 56, 204, 1.2, '#ffffff', '#e2e8f0', '#94a3b8')
  fluffyCloud(ctx, CX + 56, 204, 1.2, '#ffffff', '#e2e8f0', '#94a3b8')
  ctx.save()
  ctx.translate(CX, 28)
  ctx.fillStyle = c1
  ctx.strokeStyle = '#92400e'
  ctx.lineWidth = 2.2
  // Topete e asinhas laterais
  ctx.beginPath()
  ctx.ellipse(-4, -19, 4, 8, -0.35, 0, TAU)
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(0, 0, 18, 0, TAU)
  ctx.fill()
  ctx.stroke()
  // Olhos brilhantes e bochechas rosadas
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#09090b'
    ctx.beginPath()
    ctx.arc(s * 7, -3, 2.6, 0, TAU)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(s * 7 - 0.8, -4, 1, 0, TAU)
    ctx.fill()
    ctx.fillStyle = 'rgba(251, 113, 133, 0.55)'
    ctx.beginPath()
    ctx.ellipse(s * 11, 2, 3, 1.8, 0, 0, TAU)
    ctx.fill()
  }
  ctx.fillStyle = c2
  ctx.strokeStyle = '#92400e'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.ellipse(0, 4, 9.5, 5, 0, 0, TAU)
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}
