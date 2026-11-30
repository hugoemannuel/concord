import { CX, CY, TAU, drawRing, taperedArc } from './core.js'

/** Desenha o símbolo autêntico da Folha de Konoha (ponta inferior-esquerda, espiral central e cabo superior-direito). */
export function drawKonohaSymbol(ctx, x, y, scale = 1, strokeColor = '#1e293b', crossedOut = false) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(scale, scale)
  ctx.strokeStyle = strokeColor
  ctx.lineWidth = 2.0
  ctx.lineCap = 'butt'
  ctx.lineJoin = 'miter'
  ctx.miterLimit = 6

  // Espiral única contínua (centro em 1.2, 1.2) terminando no V superior-direito + cabo a ~45°
  ctx.beginPath()
  for (let i = 0; i <= 64; i++) {
    const u = i / 64
    const a = -0.15 * Math.PI + u * 3.92 * Math.PI
    const r = 0.8 + u * 7.4
    const px = 1.2 + Math.cos(a) * r
    const py = 1.2 + Math.sin(a) * r
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.lineTo(11.8, -8.2)
  ctx.stroke()

  // Triângulo oco inferior-esquerdo tangenciando a base e a parede externa esquerda
  ctx.beginPath()
  ctx.moveTo(1.2, 7.0)
  ctx.lineTo(-10.8, 7.0)
  ctx.lineTo(-5.3, -1.2)
  ctx.stroke()

  if (crossedOut) {
    ctx.strokeStyle = '#09090b'
    ctx.lineWidth = 2.6
    ctx.beginPath()
    ctx.moveTo(-16, 0)
    ctx.lineTo(16, 0)
    ctx.stroke()
  }
  ctx.restore()
}

/** Desenha a Bandana Ninja real de Konoha curvada na testa do avatar. */
export function drawKonohaHeadband(ctx, yCenter = 34, clothColor = '#1e293b', crossedOut = false, phase = 0) {
  ctx.save()
  const flutter = Math.sin(phase) * 3
  ctx.fillStyle = '#09090b'
  ctx.beginPath()
  ctx.moveTo(32, yCenter + 10)
  ctx.quadraticCurveTo(14, yCenter + 22 + flutter, 10, yCenter + 38 + flutter)
  ctx.lineTo(25, yCenter + 32 + flutter * 0.6)
  ctx.lineTo(40, yCenter + 14)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = clothColor
  ctx.beginPath()
  ctx.moveTo(34, yCenter + 10)
  ctx.quadraticCurveTo(17, yCenter + 21 + flutter, 13, yCenter + 35 + flutter)
  ctx.lineTo(25, yCenter + 30 + flutter * 0.6)
  ctx.lineTo(39, yCenter + 14)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 24
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(CX, CY, 96, Math.PI * 1.16, Math.PI * 1.84)
  ctx.stroke()
  ctx.strokeStyle = clothColor
  ctx.lineWidth = 20
  ctx.beginPath()
  ctx.arc(CX, CY, 96, Math.PI * 1.16, Math.PI * 1.84)
  ctx.stroke()

  ctx.translate(CX, yCenter - 10)
  ctx.fillStyle = '#09090b'
  ctx.beginPath()
  ctx.roundRect(-38, -14, 76, 28, 6)
  ctx.fill()
  const metal = ctx.createLinearGradient(-36, -12, 36, 12)
  metal.addColorStop(0, '#94a3b8')
  metal.addColorStop(0.45, '#f1f5f9')
  metal.addColorStop(0.75, '#cbd5e1')
  metal.addColorStop(1, '#64748b')
  ctx.fillStyle = metal
  ctx.beginPath()
  ctx.roundRect(-36, -12, 72, 24, 5)
  ctx.fill()
  ctx.fillStyle = '#334155'
  for (const sx of [-30, 30]) {
    for (const sy of [-7, 0, 7]) {
      ctx.beginPath()
      ctx.arc(sx, sy, 1.7, 0, TAU)
      ctx.fill()
    }
  }
  drawKonohaSymbol(ctx, 0, 0.5, 1.0, '#1e293b', crossedOut)
  ctx.restore()
}

/** Chapéu de Palha fiel do Luffy pousado na cabeça, sem anel ao redor do avatar. */
export function drawFullStrawHat(ctx, yTop = 37, tilt = -0.03, phase = 0) {
  ctx.save()
  ctx.translate(CX, yTop)
  ctx.rotate(tilt)

  // Cordinha vermelha discreta descendo pelas laterais externas (fora do círculo do avatar)
  const cordSway = Math.sin(phase) * 2.5
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#7f1d1d'
    ctx.lineWidth = 4.6
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(side * 66, 15)
    ctx.quadraticCurveTo(side * 98, 44, side * 95 + cordSway, 76)
    ctx.stroke()

    ctx.strokeStyle = '#dc2626'
    ctx.lineWidth = 2.6
    ctx.stroke()
  }

  // Aba curva abraçando a cabeça: sombra interna escura na parte inferior
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(-96, 16)
  ctx.bezierCurveTo(-52, 32, 52, 32, 96, 16)
  ctx.bezierCurveTo(96, 4, 48, -6, 0, -6)
  ctx.bezierCurveTo(-48, -6, -96, 4, -96, 16)
  ctx.closePath()
  const underBrim = ctx.createLinearGradient(0, 2, 0, 29)
  underBrim.addColorStop(0, '#92400e')
  underBrim.addColorStop(0.55, '#78350f')
  underBrim.addColorStop(1, '#451a03')
  ctx.fillStyle = underBrim
  ctx.fill()
  ctx.lineWidth = 2.8
  ctx.strokeStyle = '#451a03'
  ctx.stroke()
  ctx.restore()

  // Face superior da aba larga de palha com leve curvatura nas bordas
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(-95, 13)
  ctx.bezierCurveTo(-52, 27, 52, 27, 95, 13)
  ctx.bezierCurveTo(94, -4, 46, -11, 0, -11)
  ctx.bezierCurveTo(-46, -11, -94, -4, -95, 13)
  ctx.closePath()
  const brimStraw = ctx.createLinearGradient(-92, -10, 92, 24)
  brimStraw.addColorStop(0, '#ca8a04')
  brimStraw.addColorStop(0.28, '#fde047')
  brimStraw.addColorStop(0.52, '#fef08a')
  brimStraw.addColorStop(0.78, '#eab308')
  brimStraw.addColorStop(1, '#b45309')
  ctx.fillStyle = brimStraw
  ctx.fill()
  ctx.lineWidth = 3
  ctx.strokeStyle = '#451a03'
  ctx.stroke()

  // Sulcos trançados concêntricos na aba
  ctx.clip()
  ctx.strokeStyle = 'rgba(146, 64, 14, 0.34)'
  ctx.lineWidth = 1.3
  for (const offset of [4, 9, 14]) {
    ctx.beginPath()
    ctx.ellipse(0, offset, 90 - offset * 1.4, 15, 0, 0, TAU)
    ctx.stroke()
  }
  ctx.restore()

  // Copa arredondada e alta com textura trançada de palha
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(-48, 3)
  ctx.bezierCurveTo(-48, -32, -26, -38, 0, -38)
  ctx.bezierCurveTo(26, -38, 48, -32, 48, 3)
  ctx.quadraticCurveTo(0, 12, -48, 3)
  ctx.closePath()
  const domeStraw = ctx.createRadialGradient(-14, -22, 4, 0, -10, 54)
  domeStraw.addColorStop(0, '#fef9c3')
  domeStraw.addColorStop(0.45, '#fde047')
  domeStraw.addColorStop(0.82, '#eab308')
  domeStraw.addColorStop(1, '#b45309')
  ctx.fillStyle = domeStraw
  ctx.fill()
  ctx.lineWidth = 3
  ctx.strokeStyle = '#451a03'
  ctx.stroke()

  ctx.clip()
  // Tramas radiais e anéis horizontais de palha trançada na copa
  ctx.strokeStyle = 'rgba(146, 64, 14, 0.32)'
  ctx.lineWidth = 1.25
  for (let i = -5; i <= 5; i++) {
    ctx.beginPath()
    ctx.moveTo(i * 4.5, -35)
    ctx.quadraticCurveTo(i * 8.2, -16, i * 9.2, 6)
    ctx.stroke()
  }
  for (const ry of [-26, -18, -10]) {
    ctx.beginPath()
    ctx.ellipse(0, ry, 46, 7, 0, 0, Math.PI)
    ctx.stroke()
  }
  // Três pontinhos sutis da costura clássica no topo esquerdo da copa
  ctx.strokeStyle = '#7c2d12'
  ctx.lineWidth = 1.6
  for (const [sx, sy] of [[-12, -29], [-6, -31], [0, -30]]) {
    ctx.beginPath()
    ctx.moveTo(sx - 2, sy - 1)
    ctx.lineTo(sx + 2, sy + 2)
    ctx.stroke()
  }
  ctx.restore()

  // Faixa vermelha moldada na base da copa com brilho e sombra de tecido
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(-48.5, 4)
  ctx.quadraticCurveTo(0, 13, 48.5, 4)
  ctx.lineTo(46.5, -10)
  ctx.quadraticCurveTo(0, -1, -46.5, -10)
  ctx.closePath()
  const bandGrad = ctx.createLinearGradient(-48, 0, 48, 0)
  bandGrad.addColorStop(0, '#991b1b')
  bandGrad.addColorStop(0.32, '#ef4444')
  bandGrad.addColorStop(0.55, '#dc2626')
  bandGrad.addColorStop(1, '#991b1b')
  ctx.fillStyle = bandGrad
  ctx.fill()
  ctx.lineWidth = 2.2
  ctx.strokeStyle = '#450a0a'
  ctx.stroke()
  ctx.strokeStyle = 'rgba(254, 202, 202, 0.45)'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(-36, -5)
  ctx.quadraticCurveTo(-8, 1, 20, -2)
  ctx.stroke()
  ctx.restore()

  ctx.restore()
}

export function drawBleachMaskAndZangetsu(ctx, preset, phase) {
  const [red, black, bone] = preset.colors
  drawRing(ctx, 96, 12, black, 0.98, 0)
  drawRing(ctx, 98, 4.5, red, 0.96, 14)
  for (let i = 0; i < 4; i++) {
    const a = (i * TAU) / 4 + phase
    taperedArc(ctx, a, 1.4, 100, 19, red, red, 12)
    taperedArc(ctx, a + 0.08, 1.2, 100, 12, black, black, 0)
  }

  ctx.save()
  ctx.translate(208, 48)
  ctx.rotate(0.22)
  ctx.fillStyle = black
  ctx.strokeStyle = red
  ctx.lineWidth = 2
  ctx.fillRect(-5, 0, 10, 106)
  ctx.strokeRect(-5, 0, 10, 106)
  ctx.fillRect(-13, -3, 26, 6)
  ctx.fillRect(-3, -13, 6, 26)
  ctx.fillStyle = red
  ctx.fillRect(-3.5, -28, 7, 16)
  ctx.strokeStyle = '#d4d4d8'
  ctx.lineWidth = 2.4
  ctx.beginPath()
  ctx.moveTo(0, -28)
  ctx.quadraticCurveTo(10, -40 + Math.sin(phase) * 4, 4, -50)
  ctx.stroke()
  ctx.restore()

  ctx.save()
  ctx.translate(58, 52)
  ctx.rotate(-0.36)
  ctx.scale(1.18, 1.18)
  ctx.fillStyle = '#09090b'
  ctx.beginPath()
  ctx.ellipse(0, 0, 32, 23, 0, 0, TAU)
  ctx.fill()
  ctx.fillStyle = bone
  ctx.beginPath()
  ctx.ellipse(0, 0, 29, 20, 0, 0, TAU)
  ctx.fill()
  ctx.fillStyle = '#09090b'
  for (let x = -18; x <= 14; x += 8) {
    ctx.beginPath()
    ctx.moveTo(x, 12)
    ctx.lineTo(x + 4, 18)
    ctx.lineTo(x + 8, 12)
    ctx.fill()
  }
  ctx.strokeStyle = red
  ctx.lineWidth = 4.2
  ctx.lineCap = 'round'
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath()
    ctx.moveTo(-22, -6 + i * 7)
    ctx.lineTo(-4, -12 + i * 7)
    ctx.stroke()
  }
  ctx.fillStyle = '#09090b'
  ctx.beginPath()
  ctx.ellipse(8, 0, 11, 5.5, -0.18, 0, TAU)
  ctx.fill()
  ctx.fillStyle = '#facc15'
  ctx.beginPath()
  ctx.arc(9, 0, 3.4, 0, TAU)
  ctx.fill()
  ctx.restore()
}

export function drawTomoe(ctx, x, y, r, rot, color) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.fillStyle = color
  ctx.shadowColor = color
  ctx.shadowBlur = 10
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, TAU)
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(0, -r)
  ctx.quadraticCurveTo(r * 1.45, 0, r * 0.1, r * 1.65)
  ctx.quadraticCurveTo(r * 0.55, 0, -r * 0.3, -r * 0.3)
  ctx.fill()
  ctx.restore()
}

export function drawGoGlyph(ctx, x, y, s, rot, fill, edge) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.fillStyle = fill
  ctx.strokeStyle = edge
  ctx.lineWidth = 2.6
  ctx.beginPath()
  ctx.moveTo(-10 * s, -9 * s)
  ctx.lineTo(10 * s, -9 * s)
  ctx.lineTo(8 * s, 9 * s)
  ctx.lineTo(-9 * s, 9 * s)
  ctx.lineTo(-9 * s, 3 * s)
  ctx.lineTo(3 * s, 3 * s)
  ctx.lineTo(4 * s, -3 * s)
  ctx.lineTo(-10 * s, -3 * s)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.fillRect(12 * s, -12 * s, 3.8 * s, 7.5 * s)
  ctx.fillRect(17.5 * s, -11 * s, 3.8 * s, 7.5 * s)
  ctx.restore()
}

export function drawAnimeShyHand(ctx, x, y, dir, skin = '#fbcfe8', outline = '#db2777') {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(dir, 1)
  ctx.fillStyle = skin
  ctx.strokeStyle = outline
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.roundRect(-24, -7, 20, 15, 7)
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.roundRect(-8, -5, 19, 6.5, 3.2)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#f43f5e'
  ctx.globalAlpha = 0.52
  ctx.beginPath()
  ctx.arc(-14, 1, 3.8, 0, TAU)
  ctx.fill()
  ctx.restore()
}
