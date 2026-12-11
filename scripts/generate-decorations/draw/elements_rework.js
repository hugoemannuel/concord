import {
  CX, CY, TAU, pt, hexToRgba, taperedArc, glowOrb, star4, starFlare, drawFlameTongue
} from './core.js'
import { drawAuraHalo, drawBeveledRing, metalGrad, RING_R } from './crest_core.js'

function drawCrystalCluster(ctx, x, y, rot, scale, c1, c2, c3) {
  const drawShard = (ox, oy, ang, w, h) => {
    ctx.save()
    ctx.translate(ox, oy)
    ctx.rotate(ang)
    ctx.strokeStyle = '#0c4a6e'
    ctx.lineWidth = 1.6
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(0, -h)
    ctx.lineTo(w, -h * 0.25)
    ctx.lineTo(w * 0.78, h * 0.28)
    ctx.lineTo(-w * 0.78, h * 0.28)
    ctx.lineTo(-w, -h * 0.25)
    ctx.closePath()
    ctx.fillStyle = c3
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = c1
    ctx.beginPath()
    ctx.moveTo(0, -h)
    ctx.lineTo(-w, -h * 0.25)
    ctx.lineTo(-w * 0.78, h * 0.28)
    ctx.lineTo(0, h * 0.28)
    ctx.closePath()
    ctx.fill()

    ctx.fillStyle = hexToRgba(c2, 0.92)
    ctx.beginPath()
    ctx.moveTo(0, -h)
    ctx.lineTo(w * 0.45, -h * 0.25)
    ctx.lineTo(0, h * 0.28)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }

  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.scale(scale, scale)
  drawShard(-8, 2, -0.45, 5.5, 14)
  drawShard(8, 2, 0.45, 5.5, 14)
  drawShard(0, 0, 0, 8, 21)
  ctx.restore()
}

function drawCrystals(ctx, preset, phase) {
  const [iceMid, iceLight, iceDeep] = preset.colors
  drawAuraHalo(ctx, { color: iceMid, innerR: 84, outerR: 122, alpha: 0.46 })
  drawBeveledRing(ctx, {
    r: RING_R, width: 9.5, light: iceLight, mid: iceMid, dark: iceDeep,
    notches: 6, glowColor: iceMid, glowAlpha: 0.48
  })
  taperedArc(ctx, phase, 2.1, 99, 10, hexToRgba('#ffffff', 0.65), iceMid, 12)
  taperedArc(ctx, phase + Math.PI, 2.1, 99, 10, hexToRgba('#ffffff', 0.65), iceMid, 12)

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU - Math.PI / 6
    const [cx, cy] = pt(a, 101)
    const sc = i % 2 === 0 ? 1.02 : 0.84
    drawCrystalCluster(ctx, cx, cy, a + Math.PI / 2, sc, iceMid, iceLight, iceDeep)
  }
  for (let i = 0; i < 6; i++) {
    const [sx, sy] = pt((i / 6) * TAU + phase * 0.5 + 0.3, 107)
    starFlare(ctx, sx, sy, 7 + (i % 2) * 3, phase + i, iceMid, '#ffffff')
  }
}

function drawMagma(ctx, preset, phase, rng) {
  const [red, orange, basalt] = preset.colors
  const pulse = 0.5 + 0.5 * Math.sin(phase * 2)
  drawAuraHalo(ctx, { color: orange, innerR: 84, outerR: 124, alpha: 0.52 + pulse * 0.14 })

  // 1. Fumaça vulcânica escura saindo atrás da lava
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + phase * 0.25
    const [sx, sy] = pt(a, 104 + Math.sin(phase + i) * 3)
    const rg = ctx.createRadialGradient(sx, sy, 2, sx, sy, 18)
    rg.addColorStop(0, 'rgba(41,37,36,0.55)')
    rg.addColorStop(1, 'rgba(9,9,11,0)')
    ctx.fillStyle = rg
    ctx.beginPath()
    ctx.arc(sx, sy, 18, 0, TAU)
    ctx.fill()
  }

  // 2. Rio contínuo turbulento de lava incandescente (base fluida)
  const steps = 120
  const outer = []
  const inner = []
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * TAU
    const ripple = 4.5 * Math.sin(3 * a + phase) + 3.2 * Math.sin(5 * a - 2 * phase)
    outer.push(pt(a, 104 + ripple))
    inner.push(pt(a, 85 + 2 * Math.sin(4 * a - phase)))
  }
  ctx.save()
  const lavaGrad = ctx.createRadialGradient(CX, CY, 83, CX, CY, 114)
  lavaGrad.addColorStop(0, '#fef9c3')
  lavaGrad.addColorStop(0.28, '#facc15')
  lavaGrad.addColorStop(0.58, orange)
  lavaGrad.addColorStop(0.85, red)
  lavaGrad.addColorStop(1, 'rgba(127,29,29,0.25)')
  ctx.fillStyle = lavaGrad
  ctx.shadowColor = orange
  ctx.shadowBlur = 14
  ctx.beginPath()
  outer.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
  ctx.closePath()
  for (let i = inner.length - 1; i >= 0; i--) {
    const [x, y] = inner[i]
    if (i === inner.length - 1) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
  ctx.fill('evenodd')
  ctx.restore()

  // Veios brilhantes fluindo pela lava + gotas viscosas escorrendo na base
  taperedArc(ctx, phase, 2.0, 96, 7, '#fef08a', orange, 10)
  taperedArc(ctx, phase + Math.PI, 1.8, 97, 6, '#fef08a', orange, 10)
  for (const [da, dropLen] of [[Math.PI * 0.36, 15], [Math.PI * 0.52, 19], [Math.PI * 0.68, 14]]) {
    const [dx, dy] = pt(da, 103)
    ctx.save()
    ctx.fillStyle = orange
    ctx.strokeStyle = '#7f1d1d'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(dx - 4, dy)
    ctx.quadraticCurveTo(dx + 5, dy + dropLen * 0.85, dx, dy + dropLen + Math.sin(phase * 2 + da) * 2.5)
    ctx.quadraticCurveTo(dx - 5, dy + dropLen * 0.85, dx - 4, dy)
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }

  // 3. Crosta de basalto irregular e orgânica flutuando sobre o magma (tamanhos variados, sem padrão de engrenagem)
  const rocks = [
    [0.12, 0.42, 12], [0.82, 0.30, 10], [1.46, 0.48, 13], [2.22, 0.34, 11],
    [2.92, 0.44, 12], [3.68, 0.32, 10], [4.38, 0.50, 13], [5.24, 0.38, 11]
  ]
  for (let idx = 0; idx < rocks.length; idx++) {
    const [a0, span, thick] = rocks[idx]
    const pts = []
    const segs = 5
    for (let s = 0; s <= segs; s++) {
      const u = s / segs
      const a = a0 + span * u
      const jagOut = Math.sin(idx * 3.1 + s * 2.3) * 3.2
      pts.push(pt(a, RING_R + thick * 0.52 + jagOut))
    }
    for (let s = segs; s >= 0; s--) {
      const u = s / segs
      const a = a0 + span * u
      const jagIn = Math.cos(idx * 2.7 + s * 2.1) * 2.6
      pts.push(pt(a, RING_R - thick * 0.42 + jagIn))
    }
    ctx.save()
    ctx.beginPath()
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
    ctx.closePath()
    const [gx0, gy0] = pts[0]
    const [gx1, gy1] = pts[Math.floor(pts.length / 2)]
    ctx.fillStyle = metalGrad(ctx, gx0, gy0, gx1, gy1, '#44403c', basalt, '#09090b')
    ctx.shadowColor = '#fb923c'
    ctx.shadowBlur = 4
    ctx.fill()
    ctx.shadowBlur = 0
    ctx.strokeStyle = '#ea580c'
    ctx.lineWidth = 1.4
    ctx.stroke()

    // Veio fino de lava variado rachando o meio da rocha (apenas nas maiores)
    if (span >= 0.36) {
      const midA = a0 + span * (idx % 2 ? 0.38 : 0.62)
      const [c1x, c1y] = pt(midA - 0.05, RING_R - 3)
      const [c2x, c2y] = pt(midA + (idx % 2 ? 0.04 : -0.02), RING_R + 2)
      const [c3x, c3y] = pt(midA + 0.08, RING_R - 2)
      ctx.strokeStyle = '#facc15'
      ctx.lineWidth = 1.3
      ctx.beginPath()
      ctx.moveTo(c1x, c1y); ctx.lineTo(c2x, c2y); ctx.lineTo(c3x, c3y)
      ctx.stroke()
    }
    ctx.restore()
  }

  // 4. Labaredas curtas nas maiores fendas + brasas voando
  for (const fa of [0.64, 2.04, 4.98]) {
    const [fx, fy] = pt(fa, 98)
    drawFlameTongue(ctx, fx, fy, fa + Math.PI / 2, 16 + Math.sin(phase * 2 + fa) * 4, 10, red, '#fef08a', 0.28)
  }
  for (let i = 0; i < 12; i++) {
    const prog = (rng() + phase / TAU) % 1
    const a = rng() * TAU
    const [ex, ey] = pt(a, 103 + prog * 15)
    glowOrb(ctx, ex, ey, 4.2 * (1 - prog * 0.4), '#fef9c3', red, (1 - prog) * 0.92)
  }
}

function drawMushroom(ctx, x, y, rot, scale, capCol, stemCol, spotCol) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.scale(scale, scale)
  // Caule sombreado
  ctx.fillStyle = stemCol
  ctx.strokeStyle = '#1c1917'
  ctx.lineWidth = 1.8
  ctx.beginPath()
  ctx.moveTo(-4.5, 0)
  ctx.quadraticCurveTo(-5.5, 11, -3.5, 15)
  ctx.lineTo(3.5, 15)
  ctx.quadraticCurveTo(5.5, 11, 4.5, 0)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  // Lamelas na base do chapéu
  ctx.fillStyle = '#d6d3d1'
  ctx.beginPath()
  ctx.ellipse(0, 0, 12.5, 3.8, 0, 0, TAU)
  ctx.fill()
  ctx.stroke()
  // Chapéu orgânico ondulado
  const cg = ctx.createRadialGradient(-4, -7, 2, 0, -4, 14)
  cg.addColorStop(0, '#ffffff')
  cg.addColorStop(0.25, capCol)
  cg.addColorStop(1, '#312e81')
  ctx.fillStyle = capCol
  ctx.beginPath()
  ctx.moveTo(-14, 0)
  ctx.bezierCurveTo(-15, -14, 15, -14, 14, 0)
  ctx.quadraticCurveTo(0, -3.5, -14, 0)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  // Pintas mágicas brilhantes
  ctx.fillStyle = spotCol
  for (const [sx, sy, sr] of [[-6, -5.5, 2.3], [4.5, -6.5, 2], [0.5, -9, 1.8], [7, -2.5, 1.4]]) {
    ctx.beginPath()
    ctx.arc(sx, sy, sr, 0, TAU)
    ctx.fill()
  }
  ctx.restore()
}

function drawMushrooms(ctx, preset, phase) {
  const [redCap, stem, purpleGlow] = preset.colors
  drawAuraHalo(ctx, { color: purpleGlow, innerR: 84, outerR: 122, alpha: 0.42 })
  drawBeveledRing(ctx, {
    r: RING_R, width: 9, light: '#4ade80', mid: '#15803d', dark: '#052e16',
    glowColor: purpleGlow, glowAlpha: 0.35
  })
  // Musgo e folhinhas na base
  for (let i = 0; i < 12; i++) {
    const a = Math.PI * 0.1 + (i / 11) * Math.PI * 0.8
    const [lx, ly] = pt(a, 98 + (i % 2) * 4)
    ctx.save()
    ctx.translate(lx, ly)
    ctx.rotate(a + Math.PI / 2 + (i % 2 ? 0.3 : -0.3))
    ctx.fillStyle = i % 2 ? '#22c55e' : '#166534'
    ctx.beginPath()
    ctx.ellipse(0, -6, 4.5, 9, 0, 0, TAU)
    ctx.fill()
    ctx.restore()
  }
  // Cogumelos variados (principais + bioluminescentes menores)
  const spots = [
    [Math.PI * 0.5, 102, 1.15, redCap, '#ffffff'],
    [Math.PI * 0.24, 102, 1.0, purpleGlow, '#fef08a'],
    [Math.PI * 0.76, 102, 1.0, purpleGlow, '#fef08a'],
    [Math.PI * 0.37, 101, 0.78, '#2dd4bf', '#ffffff'],
    [Math.PI * 0.63, 101, 0.78, '#2dd4bf', '#ffffff'],
    [-Math.PI * 0.12, 102, 0.92, redCap, '#ffffff'],
    [Math.PI * 1.12, 102, 0.92, redCap, '#ffffff']
  ]
  for (const [a, rad, sc, col, dot] of spots) {
    const [mx, my] = pt(a, rad)
    drawMushroom(ctx, mx, my, a + Math.PI / 2, sc, col, stem, dot)
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + phase * 0.5
    const [fx, fy] = pt(a, 104 + Math.sin(phase * 2 + i) * 5)
    glowOrb(ctx, fx, fy, 6.5, '#fef08a', i % 2 ? purpleGlow : '#2dd4bf', 0.88)
  }
}

function drawWindSpiralTip(ctx, x, y, angle, color, size) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.strokeStyle = color
  ctx.lineWidth = 2.6
  ctx.lineCap = 'round'
  ctx.beginPath()
  for (let i = 0; i <= 16; i++) {
    const u = i / 16
    const a = u * Math.PI * 2.4
    const r = (1 - u * 0.78) * size
    const px = Math.cos(a) * r
    const py = Math.sin(a) * r
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.stroke()
  ctx.restore()
}

function drawWind(ctx, preset, phase) {
  const [c1, c2, c3] = preset.colors
  drawAuraHalo(ctx, { color: c1, innerR: 84, outerR: 122, alpha: 0.4 })
  // Anel de brisa translúcido sutil
  ctx.save()
  ctx.strokeStyle = hexToRgba(c2, 0.35)
  ctx.lineWidth = 8
  ctx.beginPath()
  ctx.arc(CX, CY, 96, 0, TAU)
  ctx.stroke()
  ctx.restore()

  // Correntes de vento concêntricas em camadas e espirais nas pontas
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + phase * (i % 2 === 0 ? 1 : 2)
    const r = 95 + (i % 3) * 4.5
    taperedArc(ctx, a, 1.55, r, 11, hexToRgba(i % 2 ? c1 : c3, 0.88), c2, 10)
    taperedArc(ctx, a + 0.16, 1.05, r + 3.5, 4.5, '#ffffff', c1, 6)
    if (i % 2 === 0) {
      const [tx, ty] = pt(a + 1.5, r + 5)
      drawWindSpiralTip(ctx, tx, ty, a + 1.5, c3, 7.5)
    }
  }
  // Riscos rápidos de ar voando ao redor
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + phase * 2
    const [wx, wy] = pt(a, 104 + Math.sin(phase * 2 + i) * 4)
    star4(ctx, wx, wy, 4.2, a, c3, 0.85)
  }
}

export function drawElementsRework(ctx, preset, phase, rng) {
  switch (preset.motif) {
    case 'crystals':
      drawCrystals(ctx, preset, phase)
      return true
    case 'magma':
      drawMagma(ctx, preset, phase, rng)
      return true
    case 'mushrooms':
      drawMushrooms(ctx, preset, phase)
      return true
    case 'wind':
      drawWind(ctx, preset, phase)
      return true
    default:
      return false
  }
}
