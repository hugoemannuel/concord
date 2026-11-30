import {
  CX, CY, TAU, pt, hexToRgba, taperedArc, glowOrb, starFlare, star4, drawRing, drawSmokePlume
} from './core.js'
import { drawRealFlames } from './flames.js'

function drawSmokeNeon(ctx, preset, phase, rng) {
  const [c1, c2, c3] = preset.colors
  // Anel vivo espesso + aura externa
  drawRing(ctx, 97, 14, hexToRgba(c1, 0.36), 1, 16)
  drawRing(ctx, 97, 7, c1, 0.98, 12)
  drawRing(ctx, 96, 2.5, c2, 0.88, 0)

  // Plumas volumosas de fumaça (26-34px) envolvendo a borda
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + phase * (i % 2 === 0 ? 1 : -0.5)
    const r = 98 + (i % 3) * 5 + Math.sin(phase * 2 + i) * 4
    const [x, y] = pt(a, r)
    drawSmokePlume(ctx, x, y, 16 + (i % 3) * 4, a + Math.PI / 2, c3, i % 3 === 0 ? c2 : c1)
  }

  for (let i = 0; i < 5; i++) {
    const a = (i * TAU) / 5 + phase
    taperedArc(ctx, a, 1.15, 100, 18, hexToRgba(c1, 0.58), c1, 12)
    taperedArc(ctx, a + 0.14, 0.72, 97, 8, hexToRgba(c2, 0.8), c1, 6)
  }

  // Estrela flare marcante na diagonal inferior esquerda
  const flareAngle = Math.PI * 0.78 + Math.sin(phase) * 0.08
  const [fx, fy] = pt(flareAngle, 100)
  starFlare(ctx, fx, fy, 24 + Math.sin(phase * 2) * 3, phase * 0.25, c1, c2)

  for (let i = 0; i < 10; i++) {
    const a = rng() * TAU + phase
    const [sx, sy] = pt(a, 103 + Math.sin(phase + i) * 10)
    star4(ctx, sx, sy, 4.5 + (i % 3) * 2, phase + i, i % 2 ? c2 : c1, 0.9)
  }
}

function drawVortex(ctx, preset, phase) {
  const [c1, c2, c3] = preset.colors
  // Turbilhão espacial denso (faixa de ~38px em r = 82..120)
  const ringGrad = ctx.createRadialGradient(CX, CY, 80, CX, CY, 120)
  ringGrad.addColorStop(0, 'rgba(0,0,0,0)')
  ringGrad.addColorStop(0.28, hexToRgba(c3, 0.9))
  ringGrad.addColorStop(0.62, hexToRgba(c2, 0.7))
  ringGrad.addColorStop(0.88, hexToRgba(c1, 0.32))
  ringGrad.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = ringGrad
  ctx.beginPath()
  ctx.arc(CX, CY, 120, 0, TAU)
  ctx.fill()

  for (let layer = 0; layer < 3; layer++) {
    const dir = layer % 2 === 0 ? 1 : -1
    const count = 6 + layer * 2
    const color = [c3, c2, c1][layer]
    for (let i = 0; i < count; i++) {
      const baseA = (i * TAU) / count + phase * dir * (layer + 1)
      const rad = 92 + layer * 6 + Math.sin(phase * 2 + i) * 2.5
      taperedArc(ctx, baseA, 1.45 - layer * 0.1, rad, 17 - layer * 3.5, hexToRgba(color, 0.8), color, 10)
    }
  }
  drawRing(ctx, 95, 3, hexToRgba(c1, 0.92), 1, 8)
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU + phase * (1 + (i % 2))
    const r = 88 + ((i * 7) % 28)
    const [x, y] = pt(a, r)
    ctx.fillStyle = i % 4 === 0 ? '#ffffff' : i % 2 === 0 ? c1 : c2
    ctx.beginPath()
    ctx.arc(x, y, 1.5 + (i % 3) * 0.9, 0, TAU)
    ctx.fill()
  }
}

function drawDaydream(ctx, preset, phase) {
  const cols = preset.colors
  drawRing(ctx, 97, 8, hexToRgba('#ffffff', 0.45), 1, 12)
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12 + phase * (i % 2 === 0 ? 1 : -0.5)
    const r = 99 + Math.sin(phase * 2 + i * 1.3) * 5
    const [x, y] = pt(a, r)
    const col = cols[i % cols.length]
    const nextCol = cols[(i + 1) % cols.length]
    glowOrb(ctx, x, y, 22 + (i % 3) * 5, '#ffffff', col, 0.82)
    glowOrb(ctx, x + Math.cos(a) * 6, y + Math.sin(a) * 6, 15, col, nextCol, 0.76)
  }
  for (let i = 0; i < 14; i++) {
    const a = (i * TAU) / 14 - phase
    const r = 95 + (i % 3) * 8
    const [sx, sy] = pt(a, r)
    const sc = 5.5 + (i % 3) * 3 + Math.sin(phase * 2 + i) * 1.5
    starFlare(ctx, sx, sy, sc, phase * 0.5 + i, cols[i % cols.length], '#ffffff')
  }
}

export function drawLightning(ctx, preset, phase, rng) {
  const [c1, c2, c3] = preset.colors
  drawRing(ctx, 97, 13, hexToRgba(c3, 0.55), 1, 16)
  drawRing(ctx, 97, 6, c1, 0.96, 12)
  for (let b = 0; b < 8; b++) {
    const startA = (b * TAU) / 8 + phase
    const span = 0.85 + rng() * 0.35
    const segs = 10
    ctx.strokeStyle = b % 2 === 0 ? c2 : c1
    ctx.lineWidth = b % 2 === 0 ? 4.2 : 3.0
    ctx.lineJoin = 'round'
    ctx.shadowColor = c1
    ctx.shadowBlur = 14
    ctx.beginPath()
    for (let s = 0; s <= segs; s++) {
      const u = s / segs
      const a = startA + u * span
      const jitter = Math.sin(phase * 4 + s * 3.7 + b * 2.1) * 9.5
      const [px, py] = pt(a, 100 + jitter)
      if (s === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.stroke()
  }
  ctx.shadowBlur = 0
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8 - phase * 2
    const [sx, sy] = pt(a, 103)
    star4(ctx, sx, sy, 7.5, a, c2, 0.95)
  }
}

export function drawEnergy(ctx, preset, phase, rng) {
  const [c1, c2, c3] = preset.colors
  switch (preset.motif) {
    case 'smoke_neon': return drawSmokeNeon(ctx, preset, phase, rng)
    case 'vortex': return drawVortex(ctx, preset, phase)
    case 'flames': return drawRealFlames(ctx, preset, phase, rng)
    case 'daydream': return drawDaydream(ctx, preset, phase)
    case 'lightning': return drawLightning(ctx, preset, phase, rng)
    case 'orbs_wisps': {
      drawRing(ctx, 96, 10, hexToRgba(c3, 0.72), 1, 14)
      taperedArc(ctx, phase, 2.3, 98, 16, hexToRgba(c1, 0.8), c1, 14)
      taperedArc(ctx, phase + Math.PI, 2.3, 98, 16, hexToRgba(c1, 0.8), c1, 14)
      for (let i = 0; i < 7; i++) {
        const a = (i * TAU) / 7 + phase
        const [x, y] = pt(a, 100 + Math.sin(phase * 2 + i) * 5)
        glowOrb(ctx, x, y, 18, '#ffffff', i % 2 === 0 ? c1 : c2, 0.95)
        star4(ctx, x, y, 8, phase + i, '#ffffff', 0.9)
      }
      return
    }
    case 'plasma_wave': {
      for (let k = 0; k < 3; k++) {
        const col = [c1, c2, c3][k]
        ctx.strokeStyle = col
        ctx.lineWidth = 5.5
        ctx.shadowColor = col
        ctx.shadowBlur = 12
        ctx.beginPath()
        for (let i = 0; i <= 96; i++) {
          const a = (i / 96) * TAU
          const r = 98 + Math.sin(a * 6 + phase * (k + 1) + k * 2.1) * 9
          const [x, y] = pt(a, r)
          if (i === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.closePath()
        ctx.stroke()
      }
      ctx.shadowBlur = 0
      return
    }
    case 'prism': {
      const cols = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#38bdf8', '#a855f7', '#ec4899']
      for (let i = 0; i < 7; i++) {
        const a = (i * TAU) / 7 + phase
        taperedArc(ctx, a, 1.25, 97 + (i % 2) * 4, 15, hexToRgba(cols[i], 0.85), cols[i], 12)
      }
      for (let i = 0; i < 12; i++) {
        const a = (i * TAU) / 12 - phase
        const [x, y] = pt(a, 101)
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(a)
        ctx.fillStyle = cols[i % cols.length]
        ctx.beginPath()
        ctx.moveTo(0, -8)
        ctx.lineTo(7, 0)
        ctx.lineTo(0, 8)
        ctx.lineTo(-7, 0)
        ctx.closePath()
        ctx.fill()
        ctx.restore()
      }
      return
    }
    case 'pulse_ring': {
      const pulse = 0.5 + 0.5 * Math.sin(phase * 2)
      drawRing(ctx, 96, 12 + pulse * 4, c3, 0.72, 16)
      drawRing(ctx, 97, 7, c1, 0.96, 12)
      drawRing(ctx, 104 + pulse * 8, 4, c2, 0.92 - pulse * 0.6, 10)
      for (let i = 0; i < 8; i++) {
        const [x, y] = pt((i * TAU) / 8 + phase, 99)
        glowOrb(ctx, x, y, 10 + pulse * 4, '#ffffff', c2, 0.88)
      }
      return
    }
    case 'eclipse': {
      const cg = ctx.createRadialGradient(CX, CY, 86, CX, CY, 118)
      cg.addColorStop(0, 'rgba(0,0,0,0)')
      cg.addColorStop(0.28, '#fef08a')
      cg.addColorStop(0.6, c1)
      cg.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = cg
      ctx.beginPath()
      ctx.arc(CX, CY, 118, 0, TAU)
      ctx.fill()
      drawRing(ctx, 96, 8, '#0c0a09', 0.96, 0)
      for (let i = 0; i < 16; i++) {
        const a = (i * TAU) / 16 + phase * 0.5
        const len = 14 + Math.sin(phase * 2 + i * 1.7) * 6
        const [x1, y1] = pt(a, 96)
        const [x2, y2] = pt(a, 96 + len)
        ctx.strokeStyle = i % 2 === 0 ? c2 : c1
        ctx.lineWidth = 4
        ctx.beginPath()
        ctx.moveTo(x1, y1)
        ctx.lineTo(x2, y2)
        ctx.stroke()
      }
      const [bx, by] = pt(-Math.PI / 4 + Math.sin(phase) * 0.15, 98)
      starFlare(ctx, bx, by, 22, phase, c2, '#ffffff')
      return
    }
    case 'neon_ring': {
      drawRing(ctx, 98, 16, hexToRgba(c1, 0.42), 1, 20)
      drawRing(ctx, 98, 9, c1, 0.98, 12)
      drawRing(ctx, 98, 3.5, c3, 1, 0)
      for (let i = 0; i < 6; i++) {
        const [sx, sy] = pt((i * TAU) / 6 + 0.3, 102)
        star4(ctx, sx, sy, 8, i, c3, 0.95)
      }
      return
    }
    default: {
      // holo_ring
      const g = ctx.createConicGradient(0, CX, CY)
      g.addColorStop(0, c1)
      g.addColorStop(0.33, c2)
      g.addColorStop(0.66, c3)
      g.addColorStop(1, c1)
      ctx.save()
      ctx.strokeStyle = g
      ctx.lineWidth = 12
      ctx.shadowColor = c2
      ctx.shadowBlur = 14
      ctx.beginPath()
      ctx.arc(CX, CY, 98, 0, TAU)
      ctx.stroke()
      drawRing(ctx, 91, 2.5, '#ffffff', 0.9, 0)
      drawRing(ctx, 106, 2.5, c1, 0.82, 6)
      ctx.restore()
    }
  }
}
