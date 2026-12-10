import {
  CX, CY, TAU, pt, hexToRgba, taperedArc, glowOrb, star4, drawSmokePlume
} from './core.js'
import {
  drawAuraHalo, drawPaintedMist, drawBeveledRing, RING_R
} from './crest_core.js'
import { drawThorns, drawGothicBlades, drawDarkHorns } from './dark_rework_blades.js'

function drawSpider(ctx, x, y, sc = 1) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(sc, sc)
  // 8 patas articuladas em 2 segmentos
  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 2.6
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const side of [-1, 1]) {
    const legSpecs = [
      [3, -4, 11, -13, 15, -20],
      [4, -1, 14, -6, 18, -11],
      [4, 2, 14, 4, 17, 11],
      [3, 5, 11, 12, 13, 20]
    ]
    for (const [x0, y0, mx, my, ex, ey] of legSpecs) {
      ctx.beginPath()
      ctx.moveTo(side * x0, y0)
      ctx.lineTo(side * mx, my)
      ctx.lineTo(side * ex, ey)
      ctx.stroke()
    }
  }
  // Cefalotórax e abdômen brilhante
  ctx.fillStyle = '#09090b'
  ctx.strokeStyle = '#475569'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.arc(0, 4.5, 4.2, 0, TAU)
  ctx.fill()
  ctx.stroke()
  const ag = ctx.createRadialGradient(-2, -6, 1, 0, -4, 8)
  ag.addColorStop(0, '#475569')
  ag.addColorStop(0.45, '#18181b')
  ag.addColorStop(1, '#09090b')
  ctx.fillStyle = ag
  ctx.beginPath()
  ctx.ellipse(0, -4.5, 6.2, 7.6, 0, 0, TAU)
  ctx.fill()
  ctx.stroke()
  // Ampulheta rubra de viúva-negra
  ctx.fillStyle = '#ef4444'
  ctx.beginPath()
  ctx.moveTo(-2.6, -7.8)
  ctx.lineTo(2.6, -7.8)
  ctx.lineTo(0, -4.5)
  ctx.lineTo(2.6, -1.2)
  ctx.lineTo(-2.6, -1.2)
  ctx.lineTo(0, -4.5)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawCornerWeb(ctx, cornerX, cornerY, startAngle, span, maxR, strokeCol) {
  ctx.save()
  ctx.strokeStyle = hexToRgba(strokeCol, 0.72)
  ctx.lineWidth = 1.35
  const rays = 6
  const angles = []
  for (let i = 0; i <= rays; i++) {
    const a = startAngle + (i / rays) * span
    angles.push(a)
    ctx.beginPath()
    ctx.moveTo(cornerX, cornerY)
    ctx.lineTo(cornerX + Math.cos(a) * maxR, cornerY + Math.sin(a) * maxR)
    ctx.stroke()
  }
  for (const frac of [0.34, 0.58, 0.82]) {
    const r = maxR * frac
    ctx.beginPath()
    for (let i = 0; i < rays; i++) {
      const a0 = angles[i]
      const a1 = angles[i + 1]
      const am = (a0 + a1) * 0.5
      const x0 = cornerX + Math.cos(a0) * r
      const y0 = cornerY + Math.sin(a0) * r
      const cx1 = cornerX + Math.cos(am) * (r * 0.82)
      const cy1 = cornerY + Math.sin(am) * (r * 0.82)
      const x1 = cornerX + Math.cos(a1) * r
      const y1 = cornerY + Math.sin(a1) * r
      if (i === 0) ctx.moveTo(x0, y0)
      ctx.quadraticCurveTo(cx1, cy1, x1, y1)
    }
    ctx.stroke()
  }
  ctx.restore()
}

function drawSpiderWeb(ctx, preset, phase) {
  const [silver, dark, crimson] = preset.colors
  drawAuraHalo(ctx, { color: '#7c3aed', innerR: 86, outerR: 120, alpha: 0.34 })
  drawBeveledRing(ctx, {
    r: RING_R, width: 9.5, light: '#cbd5e1', mid: '#334155', dark,
    notches: 8, rivets: 8, glowColor: crimson, glowAlpha: 0.25
  })
  drawCornerWeb(ctx, 224, 16, Math.PI * 0.52, Math.PI * 0.46, 86, silver)
  drawCornerWeb(ctx, 16, 224, -Math.PI * 0.48, Math.PI * 0.46, 68, silver)
  // Gotas de orvalho na teia
  for (const [dx, dy, off] of [[184, 48, 0], [166, 30, 1.5], [204, 68, 3.1], [48, 192, 4.4]]) {
    const p = 0.65 + 0.35 * Math.sin(phase * 2 + off)
    glowOrb(ctx, dx, dy, 4.5, '#ffffff', silver, p)
  }
  // Fio de seda e aranha balançando suave
  const sx = 204
  const sy = 64 + Math.sin(phase) * 7
  ctx.strokeStyle = hexToRgba('#f8fafc', 0.86)
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(sx, 16)
  ctx.lineTo(sx, sy)
  ctx.stroke()
  drawSpider(ctx, sx, sy + 4, 1.08)
  taperedArc(ctx, Math.PI * 0.6 + Math.sin(phase) * 0.08, Math.PI * 0.45, 102, 7, hexToRgba(crimson, 0.55), crimson, 8)
}

function drawDarkEyes(ctx, preset, phase) {
  const [crimson, purple, abyss] = preset.colors
  drawAuraHalo(ctx, { color: purple, innerR: 84, outerR: 124, alpha: 0.48 })
  drawPaintedMist(ctx, phase, { primary: purple, secondary: crimson, count: 6, baseR: 98, spread: 16, alpha: 0.45 })
  drawBeveledRing(ctx, {
    r: RING_R, width: 11, light: '#3f3f46', mid: '#18181b', dark: abyss, glowColor: purple, glowAlpha: 0.45
  })
  // Plumas sombrias envolvendo o contorno
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + phase * 0.25
    const [px, py] = pt(a, 102 + Math.sin(phase * 2 + i) * 3)
    drawSmokePlume(ctx, px, py, 18, a + Math.PI / 2, abyss, i % 2 === 0 ? '#2e1065' : '#450a0a')
  }
  // 5 pares de olhos demoníacos grandes e incandescentes emergindo das sombras
  const eyeSpots = [
    [40, 44, -0.38, crimson, 0],
    [198, 46, 0.36, purple, 1.4],
    [22, 122, -0.08, crimson, 2.8],
    [38, 192, 0.35, purple, 4.1],
    [198, 194, -0.36, crimson, 5.2]
  ]
  for (const [ex, ey, tilt, col, off] of eyeSpots) {
    const blink = 1 - 0.55 * Math.pow(Math.max(0, Math.sin(phase + off)), 10)
    ctx.save()
    ctx.translate(ex, ey)
    ctx.rotate(tilt)
    ctx.shadowColor = col
    ctx.shadowBlur = 14
    for (const s of [-1, 1]) {
      ctx.save()
      ctx.translate(s * 12.5, 0)
      ctx.rotate(s * -0.24)
      ctx.scale(1, blink)
      ctx.fillStyle = '#09090b'
      ctx.beginPath()
      ctx.moveTo(-12.5, 0)
      ctx.quadraticCurveTo(0, -8.5, 12.5, 0)
      ctx.quadraticCurveTo(0, 8.5, -12.5, 0)
      ctx.fill()
      ctx.fillStyle = col
      ctx.beginPath()
      ctx.moveTo(-10, 0)
      ctx.quadraticCurveTo(0, -6.5, 10, 0)
      ctx.quadraticCurveTo(0, 6.5, -10, 0)
      ctx.fill()
      // Brilho central amarelo/rosa + pupila vertical felina
      ctx.fillStyle = col === crimson ? '#fca5a5' : '#f5d0fe'
      ctx.beginPath()
      ctx.arc(0, 0, 3.2, 0, TAU)
      ctx.fill()
      ctx.fillStyle = '#09090b'
      ctx.beginPath()
      ctx.ellipse(0, 0, 1.5, 4.6, 0, 0, TAU)
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(-2.5, -1.6, 1.3, 0, TAU)
      ctx.fill()
      ctx.restore()
    }
    ctx.restore()
  }
}

function drawBloodMoon(ctx, preset, phase) {
  const [crimson, rose, abyss] = preset.colors
  drawAuraHalo(ctx, { color: crimson, innerR: 84, outerR: 124, alpha: 0.52 })
  drawPaintedMist(ctx, phase, { primary: crimson, secondary: rose, count: 6, baseR: 98, spread: 16, alpha: 0.45 })
  drawBeveledRing(ctx, {
    r: RING_R, width: 10, light: rose, mid: crimson, dark: abyss,
    notches: 8, glowColor: crimson, glowAlpha: 0.5
  })
  // Grande Lua de Sangue texturizada com corona e crateras
  const mx = 46
  const my = 46
  glowOrb(ctx, mx, my, 42 + Math.sin(phase) * 3.5, '#fecdd3', crimson, 0.9)
  ctx.save()
  ctx.translate(mx, my)
  const mg = ctx.createRadialGradient(-8, -8, 3, 0, 0, 28)
  mg.addColorStop(0, '#fda4af')
  mg.addColorStop(0.45, crimson)
  mg.addColorStop(1, abyss)
  ctx.fillStyle = mg
  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 2.4
  ctx.beginPath()
  ctx.arc(0, 0, 27, 0, TAU)
  ctx.fill()
  ctx.stroke()
  // Crateras lunares sutis
  ctx.fillStyle = hexToRgba('#450a0a', 0.62)
  for (const [cx, cy, cr] of [[-8, -5, 5.2], [9, 5, 6.5], [-4, 10, 4], [8, -10, 3.2]]) {
    ctx.beginPath()
    ctx.arc(cx, cy, cr, 0, TAU)
    ctx.fill()
  }
  ctx.restore()
  // Nuvem sombria cruzando a Lua de Sangue + gota rubra na base
  drawSmokePlume(ctx, 28 + Math.sin(phase) * 4, 62, 14, 0.2, abyss, '#450a0a')
  ctx.fillStyle = crimson
  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(CX, 212)
  ctx.quadraticCurveTo(CX + 7, 224, CX, 229)
  ctx.quadraticCurveTo(CX - 7, 224, CX, 212)
  ctx.fill()
  ctx.stroke()
  // Morcegos sutis voando em órbita + brasas escarlates
  for (let i = 0; i < 3; i++) {
    const a = -0.35 + i * 0.42 + Math.sin(phase + i) * 0.06
    const [bx, by] = pt(a, 108)
    ctx.save()
    ctx.translate(bx, by)
    ctx.rotate(a + Math.PI / 2)
    ctx.fillStyle = '#09090b'
    ctx.beginPath()
    ctx.moveTo(0, -2)
    ctx.quadraticCurveTo(8, -8, 12, 2)
    ctx.quadraticCurveTo(5, 0, 0, 3)
    ctx.quadraticCurveTo(-5, 0, -12, 2)
    ctx.quadraticCurveTo(-8, -8, 0, -2)
    ctx.fill()
    ctx.restore()
  }
  for (let i = 0; i < 8; i++) {
    const [sx, sy] = pt((i / 8) * TAU + phase * 0.5, 104)
    star4(ctx, sx, sy, 5.5 + (i % 2) * 2.5, phase + i, rose, 0.92)
  }
}

export function drawDarkRework(ctx, preset, phase) {
  switch (preset.motif) {
    case 'spider_web':
      drawSpiderWeb(ctx, preset, phase)
      return true
    case 'dark_eyes':
      drawDarkEyes(ctx, preset, phase)
      return true
    case 'blood_moon':
      drawBloodMoon(ctx, preset, phase)
      return true
    case 'thorns':
      drawThorns(ctx, preset, phase)
      return true
    case 'gothic_blades':
      drawGothicBlades(ctx, preset, phase)
      return true
    case 'dark_horns':
      drawDarkHorns(ctx, preset)
      return true
    default:
      return false
  }
}
