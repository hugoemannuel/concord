import {
  CX, CY, TAU, pt, hexToRgba, taperedArc, glowOrb, star4,
  drawFlower, drawRose, drawRing, drawButterfly, fluffyCloud
} from './core.js'
import { drawRealFlames } from './flames.js'
import { drawLightning } from './energy.js'
import { drawElementsRework } from './elements_rework.js'

function drawSnowflake(ctx, x, y, r, color) {
  ctx.save()
  ctx.translate(x, y)
  ctx.strokeStyle = color
  ctx.lineWidth = 2.2
  for (let i = 0; i < 6; i++) {
    ctx.save()
    ctx.rotate((i * TAU) / 6)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(0, -r)
    ctx.moveTo(-r * 0.32, -r * 0.62)
    ctx.lineTo(0, -r * 0.44)
    ctx.lineTo(r * 0.32, -r * 0.62)
    ctx.stroke()
    ctx.restore()
  }
  ctx.restore()
}

function drawLeafShape(ctx, x, y, len, rot, fill, vein = '') {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.moveTo(0, -len * 0.62)
  ctx.quadraticCurveTo(len * 0.54, -len * 0.1, 0, len * 0.62)
  ctx.quadraticCurveTo(-len * 0.54, -len * 0.1, 0, -len * 0.62)
  ctx.fill()
  if (vein) {
    ctx.strokeStyle = vein
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(0, -len * 0.45)
    ctx.lineTo(0, len * 0.45)
    ctx.stroke()
  }
  ctx.restore()
}

function drawCrystals(ctx, preset, phase) {
  const [c1, c2, c3] = preset.colors
  drawRing(ctx, 96, 10, c1, 0.9, 12)
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12 + phase * 0.25
    const [x, y] = pt(a, 101)
    const h = i % 2 === 0 ? 22 : 16
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(a + Math.PI / 2)
    ctx.fillStyle = c3
    ctx.beginPath()
    ctx.moveTo(0, -h)
    ctx.lineTo(8.5, -h * 0.24)
    ctx.lineTo(6.5, 6)
    ctx.lineTo(-6.5, 6)
    ctx.lineTo(-8.5, -h * 0.24)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = c2
    ctx.beginPath()
    ctx.moveTo(0, -h)
    ctx.lineTo(8.5, -h * 0.24)
    ctx.lineTo(0, 6)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.restore()
  }
}

function drawSnow(ctx, preset, phase, rng) {
  const [c1, c2] = preset.colors
  drawRing(ctx, 96, 10, hexToRgba(c2, 0.68), 1, 12)
  for (let i = 0; i < 18; i++) {
    const prog = (rng() + phase / TAU) % 1
    const a = rng() * TAU + Math.sin(prog * TAU + i) * 0.14
    const r = 90 + ((i * 7 + prog * 18) % 26)
    const [x, y] = pt(a, r)
    if (i % 3 === 0) drawSnowflake(ctx, x, y, 8.5, c1)
    else {
      ctx.fillStyle = i % 2 === 0 ? c1 : c2
      ctx.beginPath()
      ctx.arc(x, y, 3.2, 0, TAU)
      ctx.fill()
    }
  }
}

function drawRainCloud(ctx, preset, phase) {
  const [c1, c2, c3] = preset.colors
  drawRing(ctx, 96, 6, hexToRgba(c3, 0.45), 1, 8)
  for (let i = 0; i < 8; i++) {
    const prog = (phase / TAU + i * 0.13) % 1
    const x = 40 + i * 22
    const y = 32 + prog * 44
    ctx.fillStyle = i % 2 === 0 ? c3 : c2
    ctx.globalAlpha = Math.sin(prog * Math.PI)
    ctx.beginPath()
    ctx.moveTo(x, y - 6)
    ctx.quadraticCurveTo(x + 5, y + 4, x, y + 6)
    ctx.quadraticCurveTo(x - 5, y + 4, x, y - 6)
    ctx.fill()
    ctx.globalAlpha = 1
  }
  const bob = Math.sin(phase) * 2.5
  fluffyCloud(ctx, 60, 34 + bob, 1.25, c1, c2, '#94a3b8')
  fluffyCloud(ctx, 180, 38 - bob, 1.15, c1, c3, '#94a3b8')
  fluffyCloud(ctx, CX, 26 + bob * 0.6, 1.55, '#ffffff', c2, '#94a3b8')
}

function drawWaves(ctx, preset, phase) {
  const [c1, c2, c3] = preset.colors
  drawRing(ctx, 96, 12, c1, 0.92, 10)
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 + phase
    taperedArc(ctx, a, 1.35, 100, 20, c2, c2, 10)
    taperedArc(ctx, a + 0.18, 0.95, 104, 10, c3, '#ffffff', 4)
    const [fx, fy] = pt(a + 1.0, 107)
    for (let d = 0; d < 3; d++) {
      ctx.fillStyle = c3
      ctx.beginPath()
      ctx.arc(fx + d * 4, fy - d * 2.5, 3 - d * 0.4, 0, TAU)
      ctx.fill()
    }
  }
}

function drawMagma(ctx, preset, phase, rng) {
  const [c1, c2, c3] = preset.colors
  drawRing(ctx, 96, 18, c3, 0.98, 4)
  drawRealFlames(ctx, { colors: [c2, c1, '#fef08a'] }, phase, rng)
  for (let i = 0; i < 20; i++) {
    const a = (i * TAU) / 20
    const [x1, y1] = pt(a, 88)
    const [x2, y2] = pt(a + 0.1 * Math.sin(i), 106)
    ctx.strokeStyle = c3
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.stroke()
  }
}

function drawButterflies(ctx, preset, phase) {
  const [c1, c2, c3] = preset.colors
  taperedArc(ctx, Math.PI * 0.4, Math.PI * 1.25, 97, 10, hexToRgba(c2, 0.72), c3, 14)
  for (let i = 0; i < 16; i++) {
    const a = Math.PI * 0.35 + (i / 15) * Math.PI * 1.4
    const r = 95 + Math.sin(phase * 2 + i) * 7
    const [sx, sy] = pt(a, r)
    star4(ctx, sx, sy, 4.5 + (i % 3), phase + i, '#ffffff', 0.9)
  }
  const positions = [
    [Math.PI * 1.18, 104, 24, 0],
    [Math.PI * 0.92, 105, 18, 1.3],
    [Math.PI * 0.68, 104, 15, 2.5],
    [Math.PI * 1.44, 106, 17, 3.8],
    [Math.PI * 0.48, 103, 13, 5.1]
  ]
  for (const [a, rad, sz, off] of positions) {
    const [bx, by] = pt(a + Math.sin(phase + off) * 0.04, rad + Math.cos(phase * 2 + off) * 3)
    drawButterfly(ctx, bx, by, sz, phase * 3 + off, a + Math.PI / 2, c1, c3)
  }
}

function drawFloralWreath(ctx, preset, phase) {
  const [c1, c2, c3] = preset.colors
  drawRing(ctx, 97, 12, c3, 0.94, 6)
  for (let i = 0; i < 16; i++) {
    const a = (i * TAU) / 16
    const [lx, ly] = pt(a + 0.14, 99)
    drawLeafShape(ctx, lx, ly, 20, a + Math.PI * 0.3, c3, hexToRgba(c1, 0.45))
  }
  for (let i = 0; i < 10; i++) {
    const a = (i * TAU) / 10 + Math.sin(phase) * 0.03
    const [fx, fy] = pt(a, 101 + (i % 2) * 3)
    drawRose(ctx, fx, fy, 15 + (i % 2) * 3, c1, c2, c3, a + phase * 0.2)
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8 + 0.2 + phase * 0.5
    const [sx, sy] = pt(a, 107)
    star4(ctx, sx, sy, 5, phase, '#ffffff', 0.85)
  }
}

function drawLotus(ctx, preset, phase) {
  const [c1, c2, c3] = preset.colors
  drawRing(ctx, 96, 9, c3, 0.9, 10)
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 + phase * 0.25
    const [x, y] = pt(a, 102)
    drawFlower(ctx, x, y, 16, 8, i % 2 === 0 ? c1 : c2, '#fde047', a)
  }
  for (let i = 0; i < 8; i++) {
    const [sx, sy] = pt((i * TAU) / 8 - phase, 97)
    glowOrb(ctx, sx, sy, 8, '#ffffff', c3, 0.85)
  }
}

function drawMushrooms(ctx, preset, phase) {
  const [c1, c2, c3] = preset.colors
  drawRing(ctx, 97, 10, '#15803d', 0.95, 6)
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * 0.15 + (i / 6) * Math.PI * 0.7
    const [x, y] = pt(a, 101)
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(a - Math.PI / 2)
    ctx.fillStyle = c2
    ctx.fillRect(-5, 0, 10, 14)
    ctx.fillStyle = i % 2 === 0 ? c1 : c3
    ctx.beginPath()
    ctx.arc(0, 0, 13.5, Math.PI, 0)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(-5, -5, 2.3, 0, TAU)
    ctx.arc(4, -6, 2, 0, TAU)
    ctx.arc(0, -2.5, 1.7, 0, TAU)
    ctx.fill()
    ctx.restore()
  }
  for (let i = 0; i < 10; i++) {
    const [sx, sy] = pt((i * TAU) / 10 + phase, 104)
    glowOrb(ctx, sx, sy, 7, '#fef08a', c3, 0.85)
  }
}

function drawSunflowers(ctx, preset) {
  const [c1, c2, c3] = preset.colors
  drawRing(ctx, 97, 11, '#4d7c0f', 0.95, 4)
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8
    const [lx, ly] = pt(a + 0.2, 100)
    drawLeafShape(ctx, lx, ly, 20, a + 0.5, '#16a34a', '#4ade80')
    const [x, y] = pt(a, 101)
    drawFlower(ctx, x, y, 17, 12, i % 2 ? c1 : c2, c3, a)
  }
}

export function drawElementsNature(ctx, preset, phase, rng) {
  if (drawElementsRework(ctx, preset, phase, rng)) return
  const [c1, c2, c3] = preset.colors
  switch (preset.motif) {
    case 'crystals': return drawCrystals(ctx, preset, phase)
    case 'snow': return drawSnow(ctx, preset, phase, rng)
    case 'storm':
      drawRainCloud(ctx, { colors: ['#94a3b8', '#475569', preset.colors[1]] }, phase)
      return drawLightning(ctx, { colors: [preset.colors[2], preset.colors[1], '#334155'] }, phase, rng)
    case 'waves': return drawWaves(ctx, preset, phase)
    case 'magma': return drawMagma(ctx, preset, phase, rng)
    case 'leaves':
    case 'sakura': {
      drawRing(ctx, 96, 8, hexToRgba(c1, 0.8), 1, 8)
      for (let i = 0; i < 16; i++) {
        const prog = (rng() + phase / TAU) % 1
        const a = (i * TAU) / 16 + prog * 0.4
        const [x, y] = pt(a, 94 + Math.sin(prog * TAU + i) * 12)
        if (preset.motif === 'sakura') {
          if (i % 3 === 0) drawFlower(ctx, x, y, 12, 5, c1, c2, prog * TAU)
          else drawLeafShape(ctx, x, y, 12, prog * TAU + i, i % 2 ? c1 : c2, c3)
        } else {
          drawLeafShape(ctx, x, y, 16, prog * TAU + i, i % 2 ? c1 : c2, c3)
        }
      }
      return
    }
    case 'wind': {
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6 + phase
        taperedArc(ctx, a, 1.6, 97 + (i % 2) * 6, 13, hexToRgba(i % 2 ? c1 : c3, 0.85), c2, 10)
      }
      return
    }
    case 'rain_cloud': return drawRainCloud(ctx, preset, phase)
    case 'butterflies': return drawButterflies(ctx, preset, phase)
    case 'floral_wreath': return drawFloralWreath(ctx, preset, phase)
    case 'lotus': return drawLotus(ctx, preset, phase)
    case 'vines': {
      drawRing(ctx, 97, 11, c1, 0.95, 6)
      for (let i = 0; i < 18; i++) {
        const a = (i * TAU) / 18 + Math.sin(phase) * 0.05
        const [x, y] = pt(a, 100)
        drawLeafShape(ctx, x, y, 18, a + (i % 2 ? 0.5 : -0.5), i % 2 ? c2 : c3, c1)
      }
      return
    }
    case 'fireflies': {
      drawRing(ctx, 97, 8, c3, 0.82, 8)
      for (let i = 0; i < 14; i++) {
        const a = (i * TAU) / 14 + Math.sin(phase + i) * 0.15
        const [x, y] = pt(a, 96 + Math.cos(phase * 2 + i * 1.7) * 9)
        glowOrb(ctx, x, y, 11 + Math.sin(phase * 2 + i) * 3, '#ffffff', i % 2 ? c1 : c2, 0.94)
      }
      return
    }
    case 'mushrooms': return drawMushrooms(ctx, preset, phase)
    case 'sunflowers': return drawSunflowers(ctx, preset)
    case 'tropical': {
      drawRing(ctx, 97, 11, c1, 0.94, 4)
      for (let i = 0; i < 12; i++) {
        const a = (i * TAU) / 12
        const [x, y] = pt(a, 101)
        drawLeafShape(ctx, x, y, 22, a + 0.35, i % 2 ? c1 : c2, c3)
        if (i % 3 === 0) drawFlower(ctx, x, y, 13, 5, c3, '#ef4444', a)
      }
      return
    }
    case 'sand_ring': {
      drawRing(ctx, 97, 13, c2, 0.95, 6)
      taperedArc(ctx, 0.3, 2.5, 99, 17, hexToRgba(c1, 0.88), c1, 8)
      taperedArc(ctx, Math.PI + 0.4, 2.3, 99, 17, hexToRgba(c3, 0.8), c1, 6)
      for (let i = 0; i < 20; i++) {
        const [x, y] = pt((i * TAU) / 20, 96 + (i % 3) * 5)
        ctx.fillStyle = c3
        ctx.beginPath()
        ctx.arc(x, y, 2.4, 0, TAU)
        ctx.fill()
      }
      return
    }
    default: {
      taperedArc(ctx, -Math.PI * 0.9, Math.PI * 1.4, 98, 22, hexToRgba(c1, 0.82), c1, 14)
      taperedArc(ctx, -Math.PI * 0.4, Math.PI * 1.2, 101, 18, hexToRgba(c2, 0.82), c2, 12)
      taperedArc(ctx, 0.6, Math.PI * 1.1, 95, 14, hexToRgba(c3, 0.8), c3, 12)
      for (let i = 0; i < 10; i++) {
        const [sx, sy] = pt((i * TAU) / 10, 105)
        star4(ctx, sx, sy, 6, i, '#ffffff', 0.95)
      }
    }
  }
}
