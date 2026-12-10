import {
  CX, CY, TAU, pt, hexToRgba, taperedArc, glowOrb, star4, starFlare,
  drawRing, drawCrescent, drawSkull, drawSmokePlume
} from './core.js'
import { drawCyberRework } from './cyber_rework.js'
import { drawDarkRework } from './dark_rework.js'

export function drawCyberpunk(ctx, preset, phase) {
  if (drawCyberRework(ctx, preset)) return
  const [c1, c2, c3] = preset.colors
  switch (preset.motif) {
    case 'cyber_hud':
    case 'visor': {
      drawRing(ctx, 95, 8, c1, 0.94, 12)
      for (let i = 0; i < 4; i++) {
        const a = (i * TAU) / 4 + 0.28
        ctx.strokeStyle = i % 2 === 0 ? c1 : c2
        ctx.lineWidth = 8
        ctx.shadowColor = c1
        ctx.shadowBlur = 12
        ctx.beginPath()
        ctx.arc(CX, CY, 103, a, a + 0.68)
        ctx.stroke()
      }
      ctx.fillStyle = c2
      ctx.font = 'bold 11px monospace'
      ctx.fillText('SYS//99', 24, 46)
      const [sx, sy] = pt(phase, 103)
      glowOrb(ctx, sx, sy, 9, '#ffffff', c2, 0.98)
      return
    }
    case 'circuit': {
      drawRing(ctx, 96, 10, c1, 0.94, 10)
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8
        const [x1, y1] = pt(a, 96)
        const [x2, y2] = pt(a + 0.12, 110)
        ctx.strokeStyle = i % 2 ? c2 : c1
        ctx.lineWidth = 3.8
        ctx.beginPath()
        ctx.moveTo(x1, y1)
        ctx.lineTo(x2, y2)
        ctx.stroke()
        ctx.fillStyle = c2
        ctx.beginPath()
        ctx.arc(x2, y2, 4.5, 0, TAU)
        ctx.fill()
      }
      const [px, py] = pt(phase, 102)
      glowOrb(ctx, px, py, 10, '#ffffff', c2, 0.98)
      return
    }
    case 'glitch': {
      for (let k = 0; k < 3; k++) {
        const shift = Math.sin(phase * 4 + k * 2) * 4.5
        ctx.save()
        ctx.translate(shift, -shift * 0.5)
        ctx.strokeStyle = [c1, c2, c3][k]
        ctx.lineWidth = 6.5
        ctx.beginPath()
        ctx.arc(CX, CY, 97, 0, TAU)
        ctx.stroke()
        ctx.restore()
      }
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6 + Math.floor(phase * 3)
        const [bx, by] = pt(a, 103)
        ctx.fillStyle = [c1, c2, c3][i % 3]
        ctx.fillRect(bx - 13, by - 4, 26, 8)
      }
      return
    }
    case 'matrix': {
      drawRing(ctx, 96, 10, c1, 0.9, 12)
      ctx.fillStyle = c2
      ctx.font = 'bold 12px monospace'
      for (let i = 0; i < 12; i++) {
        const [mx, my] = pt((i * TAU) / 12, 102 + Math.sin(phase * 2 + i) * 4)
        ctx.fillText(i % 2 === 0 ? '01' : '10', mx - 8, my + 4)
      }
      return
    }
    case 'radar':
    case 'laser_scan': {
      drawRing(ctx, 96, 9, c1, 0.94, 10)
      drawRing(ctx, 106, 3.5, c2, 0.82, 6)
      taperedArc(ctx, phase, 0.95, 100, 18, hexToRgba(c2, 0.85), c1, 14)
      const [px, py] = pt(phase + 0.75, 102)
      glowOrb(ctx, px, py, 10, '#ffffff', c2, 1)
      return
    }
    case 'synthwave': {
      const cols = [c1, c2, c3]
      cols.forEach((col, i) => {
        taperedArc(ctx, phase + i * 2.1, 1.8, 94 + i * 5, 12, col, col, 12)
      })
      return
    }
    case 'headset': {
      drawRing(ctx, 97, 11, c3, 0.96, 4)
      ctx.strokeStyle = c1
      ctx.lineWidth = 10
      ctx.beginPath()
      ctx.arc(CX, CY, 104, Math.PI * 1.1, Math.PI * 1.9)
      ctx.stroke()
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.arc(CX, CY, 104, Math.PI * 1.25, Math.PI * 1.75)
      ctx.stroke()
      for (const side of [-1, 1]) {
        ctx.fillStyle = c3
        ctx.beginPath()
        ctx.roundRect(CX + side * 95 - 14, CY - 26, 28, 52, 11)
        ctx.fill()
        ctx.strokeStyle = side === -1 ? c1 : c2
        ctx.lineWidth = 4.5
        ctx.beginPath()
        ctx.roundRect(CX + side * 95 - 10, CY - 20, 20, 40, 8)
        ctx.stroke()
      }
      return
    }
    default: {
      // terminal_verde: colchetes de terminal hacker, marcas de régua e prompt >_ SYS
      drawRing(ctx, 97, 8, hexToRgba(c1, 0.72), 1, 12)
      for (const s of [-1, 1]) {
        ctx.strokeStyle = c2
        ctx.lineWidth = 4.5
        ctx.beginPath()
        ctx.arc(CX, CY, 104, s === -1 ? Math.PI * 0.72 : -Math.PI * 0.28, s === -1 ? Math.PI * 1.28 : Math.PI * 0.28)
        ctx.stroke()
      }
      ctx.fillStyle = c3
      ctx.strokeStyle = c1
      ctx.lineWidth = 2.2
      ctx.beginPath()
      ctx.roundRect(14, 28, 72, 22, 5)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = c2
      ctx.font = 'bold 11px monospace'
      ctx.fillText('>_ SYS_OK', 20, 43)
    }
  }
}

export function drawDark(ctx, preset, phase) {
  if (drawDarkRework(ctx, preset, phase)) return
  const [c1, c2, c3] = preset.colors
  switch (preset.motif) {
    case 'skulls_smoke': {
      drawRing(ctx, 96, 10, hexToRgba(c2, 0.8), 1, 8)
      for (let i = 0; i < 10; i++) {
        const a = (i * TAU) / 10 + phase * 0.4
        const [sx, sy] = pt(a, 101)
        drawSmokePlume(ctx, sx, sy, 18, a, c3, c2)
      }
      for (let i = 0; i < 5; i++) {
        taperedArc(ctx, (i * TAU) / 5 + phase * 0.5, 1.35, 100, 17, hexToRgba(c2, 0.85), c1, 10)
      }
      drawSkull(ctx, CX - 32, 198, 17, c1, c3)
      drawSkull(ctx, CX + 32, 198, 17, c1, c3)
      drawSkull(ctx, CX, 204, 21, '#ffffff', c3)
      return
    }
    case 'centipede': {
      drawRing(ctx, 96, 5, hexToRgba(c1, 0.5), 1, 8)
      const segs = 18
      for (let s = 0; s < segs; s++) {
        const u = s / segs
        const a = Math.PI * 0.35 + u * Math.PI * 1.45 + Math.sin(phase) * 0.15
        const r = 100 + Math.sin(u * Math.PI * 4 + phase * 2) * 3
        const [sx, sy] = pt(a, r)
        // Patas curvadas para trás acompanhando o corpo
        ctx.strokeStyle = c2
        ctx.lineWidth = 2.1
        ctx.lineCap = 'round'
        for (const side of [-1, 1]) {
          const [jx, jy] = pt(a - 0.05, r + side * 8)
          const [lx, ly] = pt(a - 0.11, r + side * 12)
          ctx.beginPath()
          ctx.moveTo(sx, sy)
          ctx.quadraticCurveTo(jx, jy, lx, ly)
          ctx.stroke()
        }
        ctx.fillStyle = s % 2 === 0 ? c1 : c2
        ctx.shadowColor = c2
        ctx.shadowBlur = 9
        ctx.beginPath()
        ctx.arc(sx, sy, s === segs - 1 ? 10 : 8 - u * 1.5, 0, TAU)
        ctx.fill()
      }
      // Pinças na cabeça
      const headA = Math.PI * 0.35 + ((segs - 1) / segs) * Math.PI * 1.45 + Math.sin(phase) * 0.15
      const [hx, hy] = pt(headA, 100)
      ctx.strokeStyle = '#ccfbf1'
      ctx.lineWidth = 2.6
      for (const side of [-1, 1]) {
        const [tx, ty] = pt(headA + 0.14, 100 + side * 7)
        ctx.beginPath()
        ctx.moveTo(hx, hy)
        ctx.lineTo(tx, ty)
        ctx.stroke()
      }
      return
    }
    case 'spider_web': {
      drawRing(ctx, 96, 10, c2, 0.94, 6)
      ctx.strokeStyle = hexToRgba(c1, 0.8)
      ctx.lineWidth = 1.8
      for (let i = 0; i < 6; i++) {
        const [x2, y2] = pt(-Math.PI * 0.45 + i * 0.16, 116)
        ctx.beginPath()
        ctx.moveTo(CX + 72, 24)
        ctx.lineTo(x2, y2)
        ctx.stroke()
      }
      const sy = 58 + Math.sin(phase) * 5
      ctx.strokeStyle = c1
      ctx.beginPath()
      ctx.moveTo(192, 24)
      ctx.lineTo(192, sy)
      ctx.stroke()
      ctx.fillStyle = '#09090b'
      ctx.beginPath()
      ctx.arc(192, sy, 9.5, 0, TAU)
      ctx.fill()
      ctx.fillStyle = c3
      ctx.fillRect(189.5, sy - 2.5, 5, 5)
      return
    }
    case 'bats': {
      drawRing(ctx, 96, 11, c2, 0.86, 14)
      for (let i = 0; i < 5; i++) {
        const a = (i * TAU) / 5 + phase
        const [bx, by] = pt(a, 103 + Math.sin(phase * 2 + i) * 4)
        ctx.save()
        ctx.translate(bx, by)
        ctx.rotate(a + Math.PI / 2)
        ctx.fillStyle = c1
        ctx.beginPath()
        ctx.moveTo(0, -4)
        ctx.quadraticCurveTo(14, -14, 19, 3)
        ctx.quadraticCurveTo(8, -1, 0, 5)
        ctx.quadraticCurveTo(-8, -1, -19, 3)
        ctx.quadraticCurveTo(-14, -14, 0, -4)
        ctx.fill()
        ctx.restore()
      }
      return
    }
    case 'dark_eyes': {
      drawRing(ctx, 96, 14, c3, 0.96, 14)
      for (const [ex, ey] of [[42, 46], [198, 50], [44, 194], [196, 192]]) {
        ctx.fillStyle = c1
        ctx.shadowColor = c1
        ctx.shadowBlur = 12
        ctx.beginPath()
        ctx.ellipse(ex - 7, ey, 6, 3, 0.2, 0, TAU)
        ctx.ellipse(ex + 7, ey, 6, 3, -0.2, 0, TAU)
        ctx.fill()
      }
      return
    }
    case 'blood_moon': {
      drawRing(ctx, 96, 11, c1, 0.94, 14)
      drawCrescent(ctx, 48, 48, 26, -0.6, c1)
      for (let i = 0; i < 6; i++) {
        const [sx, sy] = pt((i * TAU) / 6 + phase, 103)
        star4(ctx, sx, sy, 6.5, phase, c2, 0.95)
      }
      return
    }
    case 'thorns':
    case 'gothic_blades': {
      drawRing(ctx, 96, 12, c2, 0.96, 8)
      for (let i = 0; i < 16; i++) {
        const a = (i * TAU) / 16 + (preset.animated ? phase * 0.25 : 0)
        const [b1x, b1y] = pt(a - 0.1, 95)
        const [b2x, b2y] = pt(a + 0.1, 95)
        const [tx, ty] = pt(a + 0.05, 115)
        ctx.fillStyle = i % 2 ? c1 : c3
        ctx.beginPath()
        ctx.moveTo(b1x, b1y)
        ctx.lineTo(tx, ty)
        ctx.lineTo(b2x, b2y)
        ctx.closePath()
        ctx.fill()
      }
      return
    }
    case 'chains': {
      for (let i = 0; i < 22; i++) {
        const a = (i * TAU) / 22
        const [cx, cy] = pt(a, 99)
        ctx.save()
        ctx.translate(cx, cy)
        ctx.rotate(a + Math.PI / 2)
        ctx.strokeStyle = i % 2 ? c1 : c2
        ctx.lineWidth = 4.5
        ctx.beginPath()
        ctx.ellipse(0, 0, 9.5, 5, 0, 0, TAU)
        ctx.stroke()
        ctx.restore()
      }
      return
    }
    default: {
      // chifres_sombrios: chifres demoníacos esculpidos com névoa carmesim (sem anel chapado)
      taperedArc(ctx, 0.4, 2.2, 99, 14, hexToRgba(c2, 0.72), c2, 12)
      taperedArc(ctx, Math.PI + 0.4, 2.2, 99, 14, hexToRgba(c1, 0.85), c2, 10)
      for (const side of [-1, 1]) {
        ctx.save()
        ctx.translate(CX + side * 48, 34)
        const hg = ctx.createLinearGradient(0, 12, side * 12, -36)
        hg.addColorStop(0, c2)
        hg.addColorStop(0.45, c1)
        hg.addColorStop(1, c3)
        ctx.fillStyle = hg
        ctx.strokeStyle = '#09090b'
        ctx.lineWidth = 2.4
        ctx.beginPath()
        ctx.moveTo(-13, 12)
        ctx.quadraticCurveTo(side * 24, -26, side * 6, -38)
        ctx.quadraticCurveTo(side * 3, -12, 12, 12)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
        ctx.restore()
      }
    }
  }
}

export function drawMinimal(ctx, preset, phase) {
  const [c1, c2, c3] = preset.colors

  // Minimalista & Elegante (polido, 11-16px para destacar sem exagero)
  if (preset.motif === 'gradient_spin' || preset.motif === 'gradient_static') {
    const g = ctx.createConicGradient(preset.animated ? phase : 0, CX, CY)
    preset.colors.forEach((col, i) => g.addColorStop(i / preset.colors.length, col))
    g.addColorStop(1, preset.colors[0])
    ctx.save()
    ctx.strokeStyle = g; ctx.lineWidth = 12; ctx.shadowColor = c2; ctx.shadowBlur = 12
    ctx.beginPath(); ctx.arc(CX, CY, 97, 0, TAU); ctx.stroke()
    ctx.restore()
    return
  }
  if (preset.motif === 'pearls') {
    drawRing(ctx, 98, 5, c3, 0.85, 4)
    for (let i = 0; i < 20; i++) {
      const [px, py] = pt((i * TAU) / 20, 99)
      const g = ctx.createRadialGradient(px - 2.5, py - 2.5, 1, px, py, 7.5)
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, c2); g.addColorStop(1, c3)
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, 7.2, 0, TAU); ctx.fill()
    }
    return
  }
  if (preset.motif === 'diamonds') {
    drawRing(ctx, 97, 7, c2, 0.94, 10)
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12
      const [dx, dy] = pt(a, 100)
      star4(ctx, dx, dy, i % 2 ? 10 : 7.5, a, c1, 0.98)
    }
    return
  }
  if (preset.motif === 'confetti') {
    drawRing(ctx, 96, 8, hexToRgba(c2, 0.78), 1, 8)
    for (let i = 0; i < 20; i++) {
      const [x, y] = pt((i * TAU) / 20 + phase * 0.5, 100 + Math.sin(phase * 2 + i) * 5)
      ctx.save(); ctx.translate(x, y); ctx.rotate(phase * 2 + i)
      ctx.fillStyle = preset.colors[i % preset.colors.length]; ctx.fillRect(-5, -2.8, 10, 5.6); ctx.restore()
    }
    return
  }
  if (preset.motif === 'tiny_stars' || preset.motif === 'subtle_gleam') {
    drawRing(ctx, 97, 9, c2, 0.94, 8)
    const [gx, gy] = pt(phase, 97)
    starFlare(ctx, gx, gy, 15, phase, c3, '#ffffff')
    for (let i = 0; i < 8; i++) {
      const [sx, sy] = pt((i * TAU) / 8 + 0.4, 103)
      star4(ctx, sx, sy, 6.5, phase + i, c1, 0.95)
    }
    return
  }
  const g = ctx.createLinearGradient(20, 20, 220, 220)
  g.addColorStop(0, c3); g.addColorStop(0.5, c1); g.addColorStop(1, c2)
  ctx.save(); ctx.strokeStyle = g; ctx.lineWidth = 12; ctx.shadowColor = c1; ctx.shadowBlur = 10
  ctx.beginPath(); ctx.arc(CX, CY, 97, 0, TAU); ctx.stroke(); ctx.restore()
}
