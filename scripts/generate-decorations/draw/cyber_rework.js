import { CX, CY, TAU, pt, hexToRgba, glowOrb } from './core.js'
import { drawAuraHalo, drawBeveledRing, metalGrad, RING_R } from './crest_core.js'

function px(ctx, x, y, w, h, color) {
  ctx.fillStyle = color
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}

function drawPixelStepRing(ctx, radius, outerCol, midCol, innerCol, step = 4, steps = 72) {
  const pass = (r, sz, col) => {
    ctx.fillStyle = col
    for (let i = 0; i < steps; i++) {
      const [x, y] = pt((i * TAU) / steps, r)
      const gx = Math.round((x - sz / 2) / step) * step
      const gy = Math.round((y - sz / 2) / step) * step
      ctx.fillRect(gx, gy, sz, sz)
    }
  }
  pass(radius, step * 3.8, outerCol)
  pass(radius, step * 2.4, midCol)
  if (innerCol) pass(radius - 1, step * 1.1, innerCol)
}

function drawPixelCyber(ctx, preset) {
  const [pink, cyan, indigo] = preset.colors
  drawAuraHalo(ctx, { color: cyan, innerR: 86, outerR: 120, alpha: 0.34 })
  ctx.save()
  ctx.imageSmoothingEnabled = false
  drawPixelStepRing(ctx, 97, '#09090b', indigo, cyan, 4, 72)

  // Trilhas de circuito pixeladas ortogonais em 4 cantos
  const corners = [
    [1, -1], [-1, -1], [1, 1], [-1, 1]
  ]
  for (const [sx, sy] of corners) {
    const bx = CX + sx * 72
    const by = CY + sy * 72
    px(ctx, bx - (sx < 0 ? 18 : 0), by - 2, 18, 4, sx > 0 ? cyan : pink)
    px(ctx, bx + sx * 14 - 2, by + (sy < 0 ? -14 : 0), 4, 14, sx > 0 ? cyan : pink)
    const nx = bx + sx * 14
    const ny = by + sy * 14
    px(ctx, nx - 5, ny - 5, 10, 10, '#09090b')
    px(ctx, nx - 3, ny - 3, 6, 6, sx * sy > 0 ? pink : cyan)
    px(ctx, nx - 1, ny - 1, 2, 2, '#ffffff')
  }

  // Microchip luminoso no topo
  px(ctx, CX - 20, 12, 40, 20, '#09090b')
  px(ctx, CX - 17, 15, 34, 14, indigo)
  px(ctx, CX - 13, 18, 26, 8, '#0f172a')
  px(ctx, CX - 10, 20, 6, 4, cyan)
  px(ctx, CX - 1, 20, 6, 4, pink)
  px(ctx, CX + 8, 20, 4, 4, '#ffffff')
  for (const dx of [-14, -6, 2, 10]) {
    px(ctx, CX + dx, 8, 4, 4, cyan)
  }

  // Barra de dados/energia na base
  px(ctx, CX - 26, 208, 52, 14, '#09090b')
  px(ctx, CX - 23, 211, 46, 8, '#0f172a')
  const bars = [cyan, cyan, pink, pink, '#ffffff', cyan]
  bars.forEach((col, i) => px(ctx, CX - 20 + i * 7, 213, 5, 4, col))

  // Blocos de glitch neon nos flancos
  for (const [gx, gy, col] of [
    [12, 106, pink], [16, 114, cyan], [216, 112, cyan], [212, 122, pink],
    [22, 88, '#ffffff'], [212, 92, '#ffffff']
  ]) {
    px(ctx, gx, gy, 12, 4, col)
  }
  ctx.restore()
}

function drawHeadset(ctx, preset) {
  const [blue, lime, darkMetal] = preset.colors
  drawAuraHalo(ctx, { color: blue, innerR: 86, outerR: 120, alpha: 0.36 })
  drawBeveledRing(ctx, {
    r: RING_R, width: 8.5, light: '#64748b', mid: darkMetal, dark: '#09090b',
    glowColor: blue, glowAlpha: 0.3
  })

  // Arco da tiara acolchoada e faixa LED superior
  ctx.save()
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 17
  ctx.beginPath()
  ctx.arc(CX, CY, 106, Math.PI * 1.12, Math.PI * 1.88)
  ctx.stroke()
  ctx.strokeStyle = metalGrad(ctx, 20, 12, 220, 40, '#475569', darkMetal, '#09090b')
  ctx.lineWidth = 13
  ctx.stroke()

  // Almofada central no topo da tiara
  ctx.strokeStyle = '#334155'
  ctx.lineWidth = 8
  ctx.beginPath()
  ctx.arc(CX, CY, 100, Math.PI * 1.28, Math.PI * 1.72)
  ctx.stroke()

  // Faixa LED RGB na crista da tiara
  const ledGrad = ctx.createLinearGradient(50, 20, 190, 20)
  ledGrad.addColorStop(0, blue)
  ledGrad.addColorStop(0.5, '#38bdf8')
  ledGrad.addColorStop(1, lime)
  ctx.strokeStyle = ledGrad
  ctx.shadowColor = '#38bdf8'
  ctx.shadowBlur = 10
  ctx.lineWidth = 3.2
  ctx.beginPath()
  ctx.arc(CX, CY, 109, Math.PI * 1.2, Math.PI * 1.8)
  ctx.stroke()
  ctx.restore()

  // Haste articulada do microfone boom (lado esquerdo)
  ctx.save()
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 6.5
  ctx.beginPath()
  ctx.moveTo(24, 142)
  ctx.quadraticCurveTo(26, 178, 58, 194)
  ctx.stroke()
  ctx.strokeStyle = '#475569'
  ctx.lineWidth = 3.4
  ctx.stroke()
  // Cápsula do microfone + LED ativo
  ctx.fillStyle = '#09090b'
  ctx.beginPath()
  ctx.ellipse(61, 195, 7, 4.5, 0.4, 0, TAU)
  ctx.fill()
  glowOrb(ctx, 64, 196, 6.5, '#ffffff', lime, 0.95)
  ctx.restore()

  // Conchas auriculares 3D nos dois lados
  for (const [side, led] of [[-1, blue], [1, lime]]) {
    const cx = CX + side * 99
    ctx.save()
    ctx.translate(cx, CY)
    // Suporte metálico conectando à tiara
    ctx.fillStyle = '#334155'
    ctx.strokeStyle = '#09090b'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.roundRect(side * 2 - 5, -38, 10, 16, 3)
    ctx.fill()
    ctx.stroke()

    // Almofada acolchoada encostando no avatar
    ctx.fillStyle = '#0f172a'
    ctx.strokeStyle = '#09090b'
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.roundRect(side === -1 ? -6 : -14, -27, 20, 54, 9)
    ctx.fill()
    ctx.stroke()

    // Carcaça chanfrada externa
    ctx.fillStyle = metalGrad(ctx, -14, -24, 14, 24, '#475569', darkMetal, '#09090b')
    ctx.beginPath()
    ctx.roundRect(-12, -24, 24, 48, 10)
    ctx.fill()
    ctx.stroke()

    // Aro LED neon + grade interna
    ctx.strokeStyle = led
    ctx.shadowColor = led
    ctx.shadowBlur = 10
    ctx.lineWidth = 3.4
    ctx.beginPath()
    ctx.roundRect(-7, -17, 14, 34, 6)
    ctx.stroke()
    ctx.shadowBlur = 0

    ctx.fillStyle = hexToRgba(led, 0.25)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(0, 0, 2.5, 0, TAU)
    ctx.fill()
    ctx.restore()
  }
}

export function drawCyberRework(ctx, preset) {
  switch (preset.motif) {
    case 'pixel_cyber':
      drawPixelCyber(ctx, preset)
      return true
    case 'headset':
      drawHeadset(ctx, preset)
      return true
    default:
      return false
  }
}
