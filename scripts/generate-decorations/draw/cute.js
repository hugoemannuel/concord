import {
  CX, CY, TAU, pt, hexToRgba, drawRing, star4, drawHeart, fluffyCloud, drawCrescent
} from './core.js'
import {
  drawHoodBase, drawCapybara, drawSushi, drawStaticCute
} from './cute_extras.js'
import { drawCuteCritter } from './cute_critters.js'

function drawGoldBell(ctx, x, y, phase = 0) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(Math.sin(phase) * 0.12)
  ctx.fillStyle = '#09090b'
  ctx.beginPath()
  ctx.arc(0, 0, 14, 0, TAU)
  ctx.fill()
  const g = ctx.createRadialGradient(-4, -4, 1, 0, 0, 12)
  g.addColorStop(0, '#fef9c3')
  g.addColorStop(0.45, '#fbbf24')
  g.addColorStop(1, '#b45309')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(0, 0, 12, 0, TAU)
  ctx.fill()
  ctx.fillStyle = '#78350f'
  ctx.beginPath()
  ctx.arc(0, 4, 3, 0, TAU)
  ctx.fill()
  ctx.fillRect(-1.2, 4, 2.4, 6.5)
  ctx.restore()
}

function drawPandaHood(ctx, preset, phase) {
  const [c1, c2, c3] = preset.colors
  for (const side of [-1, 1]) {
    const ex = CX + side * 66
    const ey = 32 + Math.sin(phase + side) * 1.5
    ctx.fillStyle = '#18181b'
    ctx.beginPath()
    ctx.arc(ex, ey, 25, 0, TAU)
    ctx.fill()
    ctx.fillStyle = c2
    ctx.beginPath()
    ctx.arc(ex, ey, 22.5, 0, TAU)
    ctx.fill()
    ctx.fillStyle = c3
    ctx.beginPath()
    ctx.arc(ex, ey, 12.5, 0, TAU)
    ctx.fill()
  }
  drawHoodBase(ctx, c1, '#ffffff', 22, 99)
  ctx.save()
  ctx.fillStyle = c2
  ctx.beginPath()
  ctx.ellipse(CX - 30, 21, 13, 8, -0.25, 0, TAU)
  ctx.ellipse(CX + 30, 21, 13, 8, 0.25, 0, TAU)
  ctx.fill()
  ctx.strokeStyle = '#18181b'
  ctx.lineWidth = 2.6
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(CX - 3.5, 20, 4, 0, Math.PI)
  ctx.arc(CX + 4.5, 20, 4, 0, Math.PI)
  ctx.stroke()
  ctx.restore()
  ctx.save()
  ctx.translate(CX, 222 + Math.sin(phase * 2) * 1.5)
  ctx.fillStyle = '#18181b'
  ctx.beginPath()
  ctx.roundRect(-10, -8, 20, 20, 7)
  ctx.fill()
  ctx.fillStyle = c3
  ctx.beginPath()
  ctx.roundRect(-7.5, -5.5, 15, 15, 5.5)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(-3, -2, 6, 4.5)
  ctx.restore()
}

function drawCatHood(ctx, preset, phase) {
  const [fur, inner, accent] = preset.colors
  for (const side of [-1, 1]) {
    const ex = CX + side * 60
    const ey = 28
    ctx.save()
    ctx.translate(ex, ey)
    ctx.rotate(side * 0.35 + Math.sin(phase + side) * 0.04)
    ctx.fillStyle = '#18181b'
    ctx.beginPath()
    ctx.moveTo(-25, 18)
    ctx.quadraticCurveTo(-5, -26, 4, -28)
    ctx.quadraticCurveTo(21, -8, 23, 20)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = fur
    ctx.beginPath()
    ctx.moveTo(-21, 16)
    ctx.quadraticCurveTo(-4, -22, 3, -24)
    ctx.quadraticCurveTo(18, -7, 19, 18)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = inner
    ctx.beginPath()
    ctx.moveTo(-12, 11)
    ctx.quadraticCurveTo(0, -12, 2, -14)
    ctx.quadraticCurveTo(10, 0, 12, 11)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }
  drawHoodBase(ctx, fur, inner, 21, 99)
  ctx.save()
  ctx.strokeStyle = accent
  ctx.lineWidth = 2.6
  ctx.lineCap = 'round'
  for (const side of [-1, 1]) {
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath()
      ctx.moveTo(CX + side * 102, CY + 10 + i * 7)
      ctx.lineTo(CX + side * 118, CY + 8 + i * 10)
      ctx.stroke()
    }
  }
  ctx.restore()
  drawGoldBell(ctx, CX, 222, phase)
}

function drawBunny(ctx, preset, phase) {
  const [c1, c2, c3] = preset.colors
  drawRing(ctx, 98, 12, c1, 0.98, 6)
  drawRing(ctx, 98, 4, c2, 0.9, 0)
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(CX + side * 40, 28)
    ctx.rotate(side * 0.25 + Math.sin(phase + side) * 0.06)
    ctx.fillStyle = '#18181b'
    ctx.beginPath()
    ctx.ellipse(0, -15, 15, 30, 0, 0, TAU)
    ctx.fill()
    ctx.fillStyle = c1
    ctx.beginPath()
    ctx.ellipse(0, -15, 13, 28, 0, 0, TAU)
    ctx.fill()
    ctx.fillStyle = c2
    ctx.beginPath()
    ctx.ellipse(0, -15, 7, 20, 0, 0, TAU)
    ctx.fill()
    ctx.restore()
  }
  ctx.save()
  ctx.translate(CX, 22)
  ctx.fillStyle = c2
  ctx.beginPath()
  ctx.ellipse(-12, 0, 12, 7.5, -0.3, 0, TAU)
  ctx.ellipse(12, 0, 12, 7.5, 0.3, 0, TAU)
  ctx.fill()
  ctx.fillStyle = c3
  ctx.beginPath()
  ctx.arc(0, 0, 5.5, 0, TAU)
  ctx.fill()
  ctx.restore()
}

function drawMoonKitty(ctx, preset, phase) {
  const [c1, c2, c3] = preset.colors
  drawRing(ctx, 96, 6, hexToRgba(c1, 0.55), 1, 10)
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI * 0.8 + (i / 6) * Math.PI * 0.6
    const [sx, sy] = pt(a, 104)
    star4(ctx, sx, sy, 7.5 + (i % 2) * 3, phase * 0.5 + i, c2, 0.95)
  }
  ctx.save()
  ctx.translate(CX, 208)
  ctx.scale(1.75, 0.78)
  ctx.shadowColor = c3
  ctx.shadowBlur = 14
  drawCrescent(ctx, 0, -6, 32, Math.PI * 0.5, c1)
  ctx.restore()
  ctx.save()
  ctx.translate(CX + 30, 204 + Math.sin(phase) * 1.5)
  ctx.fillStyle = '#fb923c'
  ctx.beginPath()
  ctx.ellipse(0, 4, 17, 10, 0, 0, TAU)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(-12, -1, 9, 0, TAU)
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(-19, -5)
  ctx.lineTo(-16, -15)
  ctx.lineTo(-10, -8)
  ctx.moveTo(-12, -8)
  ctx.lineTo(-6, -15)
  ctx.lineTo(-4, -5)
  ctx.fill()
  ctx.strokeStyle = '#7c2d12'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.arc(-14, -1, 2.4, 0, Math.PI)
  ctx.stroke()
  ctx.restore()
}

function drawFox(ctx, preset, phase) {
  const [c1, c2, c3] = preset.colors
  drawRing(ctx, 97, 14, c1, 0.96, 8)
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(CX + side * 56, 30)
    ctx.rotate(side * 0.4)
    ctx.fillStyle = c1
    ctx.strokeStyle = '#7c2d12'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(-18, 14)
    ctx.lineTo(0, -24)
    ctx.lineTo(18, 14)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#18181b'
    ctx.beginPath()
    ctx.moveTo(-6, -12)
    ctx.lineTo(0, -24)
    ctx.lineTo(6, -12)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }
  ctx.save()
  ctx.translate(CX + 58, 198)
  ctx.rotate(0.4 + Math.sin(phase) * 0.12)
  ctx.fillStyle = c1
  ctx.strokeStyle = '#7c2d12'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.ellipse(0, 0, 30, 15, 0, 0, TAU)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = c3
  ctx.beginPath()
  ctx.ellipse(20, 0, 12, 9, 0, 0, TAU)
  ctx.fill()
  ctx.restore()
  drawHeart(ctx, CX - 68, 198, 9, -0.3, c2)
}

function drawAxolotl(ctx, preset, phase) {
  const [c1, c2, c3] = preset.colors
  drawRing(ctx, 97, 15, c1, 0.96, 8)
  for (const side of [-1, 1]) {
    for (let i = -1; i <= 1; i++) {
      ctx.save()
      ctx.translate(CX + side * 100, CY - 16 + i * 18)
      ctx.rotate(side * (i * 0.28) + Math.sin(phase * 2 + i) * 0.08)
      ctx.fillStyle = c2
      ctx.beginPath()
      ctx.ellipse(side * 12, 0, 14, 6, 0, 0, TAU)
      ctx.fill()
      ctx.restore()
    }
  }
  for (let i = 0; i < 6; i++) {
    const [bx, by] = pt((i * TAU) / 6 + phase, 108)
    ctx.strokeStyle = c3
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.arc(bx, by, 5.5, 0, TAU)
    ctx.stroke()
  }
}

export function drawCute(ctx, preset, phase) {
  switch (preset.motif) {
    case 'panda_hood': return drawPandaHood(ctx, preset, phase)
    case 'cat_hood': return drawCatHood(ctx, preset, phase)
    case 'bunny': return drawBunny(ctx, preset, phase)
    case 'moon_kitty': return drawMoonKitty(ctx, preset, phase)
    case 'capybara': return drawCapybara(ctx, preset, phase)
    case 'fox': return drawFox(ctx, preset, phase)
    case 'axolotl': return drawAxolotl(ctx, preset, phase)
    case 'rainbow_cloud': {
      const cols = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#38bdf8', '#a855f7']
      cols.forEach((c, idx) => {
        ctx.strokeStyle = c
        ctx.lineWidth = 4.2
        ctx.beginPath()
        ctx.arc(CX, CY, 89 + idx * 3.8, Math.PI * 0.95, Math.PI * 2.05)
        ctx.stroke()
      })
      const bob = Math.sin(phase) * 2.5
      fluffyCloud(ctx, 32, 114 + bob, 1.25, '#ffffff', '#e0f2fe', '#94a3b8')
      fluffyCloud(ctx, 208, 114 - bob, 1.25, '#ffffff', '#e0f2fe', '#94a3b8')
      return
    }
    case 'sushi': return drawSushi(ctx, preset, phase)
    default: {
      if (preset.motif.startsWith('cute_')) return drawCuteCritter(ctx, preset, phase)
      return drawStaticCute(ctx, preset)
    }
  }
}
