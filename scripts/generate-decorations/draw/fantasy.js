import {
  CX, CY, TAU, pt, hexToRgba, taperedArc, glowOrb, star4, starFlare,
  drawRing, drawCrescent, drawRose
} from './core.js'
import { drawRealFlames } from './flames.js'
import { drawFantasyRework } from './fantasy_rework.js'

export function drawFantasy(ctx, preset, phase, rng) {
  if (drawFantasyRework(ctx, preset, phase)) return
  const [c1, c2, c3] = preset.colors
  switch (preset.motif) {
    case 'wings': {
      drawRing(ctx, 96, 10, c2, 0.9, 12)
      for (const side of [-1, 1]) {
        ctx.save()
        ctx.translate(CX + side * 80, 152)
        ctx.scale(side, 1)
        ctx.rotate(Math.sin(phase) * 0.05)
        for (let f = 0; f < 5; f++) {
          ctx.fillStyle = f % 2 === 0 ? c1 : c2
          ctx.shadowColor = c2
          ctx.shadowBlur = 10
          ctx.beginPath()
          ctx.ellipse(12 + f * 4, -22 - f * 14, 28 - f * 2.5, 9, -0.35 - f * 0.12, 0, TAU)
          ctx.fill()
        }
        ctx.restore()
      }
      return
    }
    case 'crown': {
      drawRing(ctx, 97, 8, hexToRgba(c1, 0.78), 1, 12)
      taperedArc(ctx, phase * 0.3, 2.2, 98, 10, hexToRgba(c2, 0.72), c1, 10)
      ctx.save()
      ctx.translate(CX, 24)
      // Forro de veludo carmesim por trás das pontas
      ctx.fillStyle = '#991b1b'
      ctx.beginPath()
      ctx.ellipse(0, 2, 24, 16, 0, Math.PI, TAU)
      ctx.fill()
      const cg = ctx.createLinearGradient(-38, -22, 38, 14)
      cg.addColorStop(0, '#d97706')
      cg.addColorStop(0.5, c2)
      cg.addColorStop(1, c1)
      ctx.fillStyle = cg
      ctx.strokeStyle = '#78350f'
      ctx.lineWidth = 2.4
      ctx.beginPath()
      ctx.moveTo(-36, 13)
      ctx.lineTo(-42, -16)
      ctx.lineTo(-19, -2)
      ctx.lineTo(0, -25)
      ctx.lineTo(19, -2)
      ctx.lineTo(42, -16)
      ctx.lineTo(36, 13)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      for (const [gx, gy, gr, gcol] of [[0, -3, 5.5, c3], [-21, 3, 4, '#38bdf8'], [21, 3, 4, '#22c55e']]) {
        ctx.fillStyle = gcol
        ctx.beginPath()
        ctx.arc(gx, gy, gr, 0, TAU)
        ctx.fill()
      }
      ctx.restore()
      starFlare(ctx, CX + 40, 12, 11, phase, c2, '#ffffff')
      return
    }
    case 'halo': {
      drawRing(ctx, 96, 10, c2, 0.92, 12)
      ctx.save()
      ctx.translate(CX, 22 + Math.sin(phase) * 2.5)
      ctx.strokeStyle = c1
      ctx.lineWidth = 8
      ctx.shadowColor = c3
      ctx.shadowBlur = 16
      ctx.beginPath()
      ctx.ellipse(0, 0, 44, 12, 0, 0, TAU)
      ctx.stroke()
      ctx.restore()
      for (let i = 0; i < 8; i++) {
        const [sx, sy] = pt((i * TAU) / 8 + phase, 102)
        star4(ctx, sx, sy, 7.5, phase, c3, 0.95)
      }
      return
    }
    case 'celestial_arch': {
      drawRing(ctx, 97, 10, c1, 0.94, 12)
      ctx.strokeStyle = c2
      ctx.lineWidth = 5
      ctx.beginPath()
      ctx.arc(CX, CY, 108, -Math.PI * 0.85, -Math.PI * 0.15)
      ctx.stroke()
      for (const off of [-0.75, -0.5, -0.25]) {
        const [x1, y1] = pt(-Math.PI / 2 + off, 108)
        const len = off === -0.5 ? 26 : 20
        ctx.strokeStyle = c1
        ctx.lineWidth = 2.2
        ctx.beginPath()
        ctx.moveTo(x1, y1)
        ctx.lineTo(x1, y1 + len)
        ctx.stroke()
        if (off === -0.5) drawCrescent(ctx, x1, y1 + len + 5, 9, 0.5, c2)
        else star4(ctx, x1, y1 + len + 3, 7.5, phase, c2, 0.98)
      }
      return
    }
    case 'runes': {
      drawRing(ctx, 93, 6, c1, 0.94, 12)
      drawRing(ctx, 105, 4, c2, 0.9, 8)
      const runes = ['ᚠ', 'ᚢ', 'ᚦ', 'ᚨ', 'ᚱ', 'ᚲ', 'ᚷ', 'ᚹ']
      ctx.fillStyle = c3
      ctx.font = 'bold 14px monospace'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      for (let i = 0; i < runes.length; i++) {
        const [rx, ry] = pt((i * TAU) / runes.length + phase * 0.25, 99)
        ctx.fillText(runes[i], rx, ry)
      }
      return
    }
    case 'dragon': {
      drawRing(ctx, 96, 12, c1, 0.92, 12)
      for (let i = 0; i < 6; i++) {
        taperedArc(ctx, (i * TAU) / 6 + phase, 1.25, 100, 18, c1, c1, 12)
        taperedArc(ctx, (i * TAU) / 6 + phase + 0.15, 0.9, 103, 9, c2, c2, 8)
      }
      const [dx, dy] = pt(-0.35 + Math.sin(phase) * 0.08, 103)
      glowOrb(ctx, dx, dy, 16, '#ffffff', c2, 0.98)
      return
    }
    case 'phoenix': {
      drawRealFlames(ctx, preset, phase, rng)
      starFlare(ctx, CX, 18, 18, phase, c3, '#ffffff')
      return
    }
    case 'swords': {
      drawRing(ctx, 97, 8, hexToRgba(c2, 0.85), 1, 8)
      for (const side of [-1, 1]) {
        ctx.save()
        ctx.translate(CX, CY)
        ctx.rotate(side * 0.62)
        // Lâmina medieval afunilada com sulco e guarda dourada fora do raio interno
        ctx.fillStyle = c1
        ctx.strokeStyle = '#1e293b'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(-5, -96)
        ctx.lineTo(-4, -124)
        ctx.lineTo(0, -133)
        ctx.lineTo(4, -124)
        ctx.lineTo(5, -96)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
        ctx.strokeStyle = '#ffffff'
        ctx.lineWidth = 1.4
        ctx.beginPath()
        ctx.moveTo(0, -98)
        ctx.lineTo(0, -126)
        ctx.stroke()
        ctx.fillStyle = c3
        ctx.strokeStyle = '#78350f'
        ctx.lineWidth = 1.8
        ctx.beginPath()
        ctx.roundRect(-15, -99, 30, 6.5, 3)
        ctx.fill()
        ctx.stroke()
        ctx.fillStyle = '#451a03'
        ctx.fillRect(-3.5, -92.5, 7, 13)
        ctx.fillStyle = '#ef4444'
        ctx.beginPath()
        ctx.arc(0, -78, 4.5, 0, TAU)
        ctx.fill()
        ctx.restore()
      }
      return
    }
    case 'crystal_staff': {
      drawRing(ctx, 97, 9, hexToRgba(c1, 0.88), 1, 10)
      drawRing(ctx, 103, 3, '#fbbf24', 0.85, 6)
      for (const [cx, cy, sc, ang] of [[CX, 22, 1.2, 0], [38, 60, 0.85, -0.7], [202, 60, 0.85, 0.7]]) {
        ctx.save()
        ctx.translate(cx, cy)
        ctx.rotate(ang)
        ctx.scale(sc, sc)
        ctx.fillStyle = c1
        ctx.strokeStyle = '#0f172a'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(0, -18)
        ctx.lineTo(10, -4)
        ctx.lineTo(7, 12)
        ctx.lineTo(-7, 12)
        ctx.lineTo(-10, -4)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
        ctx.fillStyle = c2
        ctx.beginPath()
        ctx.moveTo(0, -18)
        ctx.lineTo(10, -4)
        ctx.lineTo(0, 12)
        ctx.closePath()
        ctx.fill()
        ctx.fillStyle = c3
        ctx.fillRect(-10, 10, 20, 5)
        ctx.restore()
      }
      starFlare(ctx, CX - 18, 12, 10, 0.2, c2, '#ffffff')
      return
    }
    default: {
      drawRing(ctx, 96, 6, c3, 0.85, 10)
      const pts = []
      for (let i = 0; i < 8; i++) pts.push(pt((i * TAU) / 8 + 0.2, 98 + (i % 2) * 9))
      ctx.strokeStyle = hexToRgba(c1, 0.9)
      ctx.lineWidth = 2.6
      ctx.beginPath()
      pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
      ctx.closePath()
      ctx.stroke()
      pts.forEach(([x, y], i) => star4(ctx, x, y, i % 2 ? 9 : 6.5, 0, c2, 0.98))
    }
  }
}
