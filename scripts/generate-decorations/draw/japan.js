import {
  CX, CY, TAU, pt, hexToRgba, drawRing, glowOrb, taperedArc, drawFlower
} from './core.js'
import { drawJapanIcons } from './japan_icons.js'

function drawLantern(ctx, x, y, tilt, red, gold, black) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(tilt)
  ctx.strokeStyle = black
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.moveTo(0, -24)
  ctx.lineTo(0, -15)
  ctx.stroke()
  glowOrb(ctx, 0, 0, 26, gold, red, 0.92)
  ctx.fillStyle = red
  ctx.strokeStyle = black
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.ellipse(0, 0, 14, 18, 0, 0, TAU)
  ctx.fill()
  ctx.stroke()
  // Tampas douradas/pretas e gomos internos
  ctx.fillStyle = black
  ctx.fillRect(-9, -19, 18, 4.5)
  ctx.fillRect(-9, 14.5, 18, 4.5)
  ctx.fillStyle = gold
  ctx.fillRect(-6, -19, 12, 2)
  ctx.fillRect(-6, 17, 12, 2)
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'
  ctx.lineWidth = 1.2
  for (const ly of [-6, 0, 6]) {
    ctx.beginPath()
    ctx.moveTo(-12.5, ly)
    ctx.lineTo(12.5, ly)
    ctx.stroke()
  }
  // Borla vermelha pendente embaixo
  ctx.strokeStyle = gold
  ctx.lineWidth = 2.6
  ctx.beginPath()
  ctx.moveTo(0, 19)
  ctx.lineTo(0, 29)
  ctx.stroke()
  ctx.restore()
}

function drawTsuru(ctx, x, y, sc, rot, col) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.scale(sc, sc)
  ctx.fillStyle = col
  ctx.strokeStyle = '#1e293b'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(0, 2)
  ctx.lineTo(-14, -8)
  ctx.lineTo(-4, 6)
  ctx.lineTo(0, 12)
  ctx.lineTo(4, 6)
  ctx.lineTo(14, -8)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(0, 2)
  ctx.lineTo(0, -13)
  ctx.lineTo(5, -10)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

export function drawJapan(ctx, preset, phase) {
  if (['mascara_oni', 'maneki_neko', 'daruma_sorte', 'ramen_tigela', 'onigiri_fofo'].includes(preset.motif)) {
    return drawJapanIcons(ctx, preset, phase)
  }

  const [c1, c2, c3] = preset.colors
  switch (preset.motif) {
    case 'portal_torii': {
      drawRing(ctx, 96, 10, hexToRgba(c3, 0.8), 1, 8)
      ctx.save()
      ctx.translate(CX, 28)
      ctx.fillStyle = c1
      ctx.strokeStyle = c2
      ctx.lineWidth = 2
      ctx.fillRect(-38, -6, 11, 32)
      ctx.fillRect(27, -6, 11, 32)
      ctx.fillRect(-48, 2, 96, 7)
      ctx.beginPath()
      ctx.moveTo(-64, -14)
      ctx.quadraticCurveTo(0, -4, 64, -14)
      ctx.lineTo(58, -5)
      ctx.quadraticCurveTo(0, 4, -58, -5)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = c2
      ctx.beginPath()
      ctx.moveTo(-66, -16)
      ctx.quadraticCurveTo(0, -6, 66, -16)
      ctx.lineTo(63, -11)
      ctx.quadraticCurveTo(0, -1, -63, -11)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
      for (let i = 0; i < 6; i++) {
        const [fx, fy] = pt((i * TAU) / 6 + phase * 0.4, 104)
        drawFlower(ctx, fx, fy, 9, 5, c3, '#f472b6', phase + i)
      }
      return
    }
    case 'onda_kanagawa': {
      drawRing(ctx, 96, 11, c1, 0.96, 8)
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6 + phase
        taperedArc(ctx, a, 1.35, 99, 20, c1, c2, 10)
        taperedArc(ctx, a + 0.18, 0.9, 103, 10, c3, '#ffffff', 4)
      }
      ctx.save()
      ctx.translate(CX, 208)
      ctx.fillStyle = c1
      ctx.beginPath()
      ctx.moveTo(-34, 14)
      ctx.lineTo(-9, -12)
      ctx.lineTo(9, -12)
      ctx.lineTo(34, 14)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = c3
      ctx.beginPath()
      ctx.moveTo(-14, -5)
      ctx.lineTo(-9, -12)
      ctx.lineTo(9, -12)
      ctx.lineTo(14, -5)
      ctx.lineTo(5, -2)
      ctx.lineTo(0, -6)
      ctx.lineTo(-5, -2)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
      return
    }
    case 'lanternas_chochin': {
      // Corda shimenawa dourada com bandeirinhas shide no topo + brilho quente
      taperedArc(ctx, Math.PI * 0.15, Math.PI * 0.7, 98, 10, hexToRgba(c2, 0.45), c1, 10)
      ctx.save()
      ctx.strokeStyle = '#d97706'
      ctx.lineWidth = 8.5
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.arc(CX, CY, 96, Math.PI * 1.12, Math.PI * 1.88)
      ctx.stroke()
      ctx.strokeStyle = '#fef3c7'
      ctx.lineWidth = 2.6
      ctx.setLineDash([7, 5])
      ctx.stroke()
      ctx.restore()
      for (const sx of [76, CX, 164]) {
        const sy = sx === CX ? 26 : 36
        ctx.fillStyle = '#ffffff'
        ctx.strokeStyle = '#334155'
        ctx.lineWidth = 1.4
        ctx.beginPath()
        ctx.moveTo(sx - 4, sy)
        ctx.lineTo(sx + 4, sy)
        ctx.lineTo(sx + 6, sy + 12)
        ctx.lineTo(sx - 4, sy + 14)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
      }
      const swing = Math.sin(phase) * 0.12
      drawLantern(ctx, 25, 128, swing, c1, c2, c3)
      drawLantern(ctx, 215, 128, -swing, c1, c2, c3)
      return
    }
    case 'leque_sensu': {
      // Fitas de seda e flores sakura em volta (sem anel chapado)
      taperedArc(ctx, -Math.PI * 0.9, Math.PI * 0.75, 97, 9, hexToRgba(c2, 0.72), c2, 8)
      taperedArc(ctx, Math.PI * 0.1, Math.PI * 0.75, 97, 9, hexToRgba(c3, 0.78), c1, 8)
      drawFlower(ctx, CX, 22, 10, 5, c3, c2, phase * 0.3)
      for (const side of [-1, 1]) {
        ctx.save()
        ctx.translate(CX + side * 95, 122)
        ctx.rotate(side * (0.18 + Math.sin(phase) * 0.08))
        ctx.fillStyle = c1
        ctx.strokeStyle = c2
        ctx.lineWidth = 2.4
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.arc(0, 0, 36, -Math.PI * 0.88, -Math.PI * 0.12)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
        // Varetas radiais de bambu e sol dourado pintado
        ctx.strokeStyle = hexToRgba(c2, 0.75)
        ctx.lineWidth = 1.4
        for (let r = 0; r <= 4; r++) {
          const ra = -Math.PI * 0.8 + (r / 4) * Math.PI * 0.6
          ctx.beginPath()
          ctx.moveTo(0, 0)
          ctx.lineTo(Math.cos(ra) * 34, Math.sin(ra) * 34)
          ctx.stroke()
        }
        ctx.fillStyle = c2
        ctx.beginPath()
        ctx.arc(0, -18, 6.5, 0, TAU)
        ctx.fill()
        ctx.restore()
      }
      return
    }
    case 'carpas_koi': {
      drawRing(ctx, 96, 8, c3, 0.85, 8)
      for (let i = 0; i < 2; i++) {
        const a = phase + i * Math.PI
        taperedArc(ctx, a, 1.45, 101, 18, i === 0 ? c1 : c2, c3, 8)
        const [tx, ty] = pt(a, 101)
        ctx.save()
        ctx.translate(tx, ty)
        ctx.rotate(a + Math.PI / 2)
        ctx.fillStyle = i === 0 ? c1 : c2
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.lineTo(-10, 14)
        ctx.lineTo(0, 8)
        ctx.lineTo(10, 14)
        ctx.closePath()
        ctx.fill()
        ctx.restore()
        const [hx, hy] = pt(a + 1.38, 101)
        ctx.save()
        ctx.translate(hx, hy)
        ctx.rotate(a + 1.38 + Math.PI / 2)
        ctx.fillStyle = i === 0 ? c1 : c2
        ctx.beginPath()
        ctx.ellipse(0, 0, 8, 12, 0, 0, TAU)
        ctx.fill()
        ctx.fillStyle = i === 0 ? '#f8fafc' : '#f97316'
        ctx.beginPath()
        ctx.arc(-2, -3, 3.2, 0, TAU)
        ctx.fill()
        ctx.restore()
      }
      return
    }
    case 'guarda_chuva_wagasa': {
      taperedArc(ctx, Math.PI * 0.4, Math.PI * 1.15, 97, 9, hexToRgba(c3, 0.78), c1, 8)
      for (let i = 0; i < 4; i++) {
        const [fx, fy] = pt(Math.PI * 0.6 + i * 0.68 + phase * 0.2, 103)
        drawFlower(ctx, fx, fy, 8, 5, c3, '#f472b6', phase + i)
      }
      // Sombrinha Wagasa tradicional com varetas de bambu radiais e flores pintadas
      ctx.save()
      ctx.translate(180, 48)
      ctx.rotate(0.45 + Math.sin(phase) * 0.05)
      ctx.fillStyle = c1
      ctx.strokeStyle = '#18181b'
      ctx.lineWidth = 2.4
      ctx.beginPath()
      ctx.arc(0, 8, 40, Math.PI, 0)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.strokeStyle = c2
      ctx.lineWidth = 1.4
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath()
        ctx.moveTo(0, -32)
        ctx.lineTo(i * 12, 8)
        ctx.stroke()
      }
      drawFlower(ctx, -14, -8, 6.5, 5, c3, c2, 0)
      drawFlower(ctx, 14, -6, 5.5, 5, c3, c2, 0.4)
      ctx.strokeStyle = '#78350f'
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.moveTo(0, -34)
      ctx.lineTo(0, 24)
      ctx.stroke()
      ctx.restore()
      return
    }
    default: {
      drawRing(ctx, 96, 8, hexToRgba(c2, 0.72), 1, 8)
      const cols = [c1, c2, c3]
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6 + phase * 0.35
        const [tx, ty] = pt(a, 102 + Math.sin(phase * 2 + i) * 3)
        drawTsuru(ctx, tx, ty, 1.2, a + Math.PI / 2, cols[i % 3])
      }
    }
  }
}
