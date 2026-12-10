import {
  CX, TAU, pt, hexToRgba, taperedArc, glowOrb, drawRose
} from './core.js'
import {
  drawAuraHalo, drawBeveledRing, drawFacetedGem, drawCrestPlaque, drawSymmetric, metalGrad, RING_R
} from './crest_core.js'

export function drawThorns(ctx, preset, phase) {
  const [crimson, graphite, rose] = preset.colors
  drawAuraHalo(ctx, { color: crimson, innerR: 86, outerR: 120, alpha: 0.38 })
  // Duas hastes orgânicas entrelaçadas (sem aro liso)
  const steps = 120
  for (const strand of [0, 1]) {
    ctx.save()
    ctx.strokeStyle = '#09090b'
    ctx.lineWidth = 8.5
    ctx.lineCap = 'round'
    ctx.beginPath()
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * TAU
      const r = RING_R + Math.sin(a * 6 + strand * Math.PI) * 5.2
      const [px, py] = pt(a, r)
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.stroke()
    ctx.strokeStyle = strand === 0 ? graphite : '#7f1d1d'
    ctx.lineWidth = 5
    ctx.stroke()
    ctx.restore()
  }
  // 16 espinhos curvos afiados ao longo das hastes
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + 0.12
    const dir = i % 2 === 0 ? 1 : -1
    const rBase = RING_R + dir * 2
    const [bx, by] = pt(a, rBase)
    ctx.save()
    ctx.translate(bx, by)
    ctx.rotate(a + Math.PI / 2)
    ctx.scale(1, dir)
    const tg = ctx.createLinearGradient(0, 0, 6, -18)
    tg.addColorStop(0, graphite)
    tg.addColorStop(0.55, crimson)
    tg.addColorStop(1, rose)
    ctx.fillStyle = tg
    ctx.strokeStyle = '#09090b'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(-4, 2)
    ctx.quadraticCurveTo(0, -10, 7, -17)
    ctx.quadraticCurveTo(6, -5, 4, 2)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }
  // 4 rosas carmesins nos cruzamentos + brasas rubras
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4
    const [rx, ry] = pt(a, 100)
    drawRose(ctx, rx, ry, 13.5, crimson, rose, '#450a0a', a + Math.sin(phase) * 0.12)
  }
  for (let i = 0; i < 8; i++) {
    const [fx, fy] = pt((i / 8) * TAU + phase * 0.5, 106)
    glowOrb(ctx, fx, fy, 4.5, '#ffffff', crimson, 0.85)
  }
}

export function drawGothicBlades(ctx, preset, phase) {
  const [silver, steel, violet] = preset.colors
  drawAuraHalo(ctx, { color: violet, innerR: 86, outerR: 124, alpha: 0.45 })
  drawBeveledRing(ctx, {
    r: RING_R, width: 10, light: silver, mid: steel, dark: '#0f172a',
    notches: 8, rivets: 4, glowColor: violet, glowAlpha: 0.45
  })
  // 8 lâminas curvas metálicas góticas em bisel duplo
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.2
    const len = i % 2 === 0 ? 27 : 20
    const [bx, by] = pt(a, RING_R + 1)
    ctx.save()
    ctx.translate(bx, by)
    ctx.rotate(a + Math.PI / 2)
    ctx.fillStyle = steel
    ctx.strokeStyle = '#09090b'
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.moveTo(-7, 4)
    ctx.quadraticCurveTo(-8, -len * 0.45, 3, -len)
    ctx.quadraticCurveTo(6, -len * 0.35, 7, 4)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = silver
    ctx.beginPath()
    ctx.moveTo(-5, 2)
    ctx.quadraticCurveTo(-6, -len * 0.45, 3, -len)
    ctx.lineTo(0, 2)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }
  // 4 gemas violetas nos eixos + reflexo de corte orbitando
  for (let i = 0; i < 4; i++) {
    const [gx, gy] = pt((i / 4) * TAU, RING_R)
    drawFacetedGem(ctx, gx, gy, 5.5, 8.5, {
      light: '#f5d0fe', mid: violet, dark: '#3b0764', glow: violet, shape: 'kite', ph: phase
    })
  }
  taperedArc(ctx, phase, 1.4, 102, 7, hexToRgba('#f5d0fe', 0.82), violet, 10)
  taperedArc(ctx, phase + Math.PI, 1.4, 102, 7, hexToRgba('#f5d0fe', 0.82), violet, 10)
}

export function drawDarkHorns(ctx, preset) {
  const [darkMetal, crimson, hornGray] = preset.colors
  drawAuraHalo(ctx, { color: crimson, innerR: 84, outerR: 122, alpha: 0.44 })
  drawSymmetric(ctx, (c) => {
    // Esporão lateral menor
    c.fillStyle = metalGrad(c, 200, 120, 232, 162, hornGray, darkMetal, '#09090b')
    c.strokeStyle = '#09090b'
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(212, 134)
    c.quadraticCurveTo(236, 124, 232, 102)
    c.quadraticCurveTo(222, 118, 208, 120)
    c.closePath()
    c.fill()
    c.stroke()

    // Chifre demoníaco principal longo e imponente no topo
    const hg = c.createLinearGradient(148, 44, 210, 6)
    hg.addColorStop(0, crimson)
    hg.addColorStop(0.32, darkMetal)
    hg.addColorStop(0.84, hornGray)
    hg.addColorStop(1, '#f4f4f5')
    c.fillStyle = hg
    c.strokeStyle = '#09090b'
    c.lineWidth = 2.4
    c.beginPath()
    c.moveTo(148, 34)
    c.bezierCurveTo(192, 42, 224, 26, 206, 6)
    c.bezierCurveTo(202, 22, 184, 26, 174, 10)
    c.quadraticCurveTo(164, 22, 140, 26)
    c.closePath()
    c.fill()
    c.stroke()
    c.strokeStyle = hexToRgba('#09090b', 0.78)
    c.lineWidth = 1.7
    for (const [x1, y1, x2, y2] of [[156, 30, 166, 22], [170, 31, 182, 21], [186, 29, 196, 17], [198, 22, 204, 12]]) {
      c.beginPath()
      c.moveTo(x1, y1)
      c.lineTo(x2, y2)
      c.stroke()
    }
  })
  drawBeveledRing(ctx, {
    r: RING_R, width: 10.5, light: hornGray, mid: darkMetal, dark: '#09090b',
    notches: 8, rivets: 6, glowColor: crimson, glowAlpha: 0.42
  })
  taperedArc(ctx, Math.PI * 0.68, Math.PI * 0.52, 99, 6, hexToRgba(crimson, 0.7), crimson, 8)
  taperedArc(ctx, -Math.PI * 0.2, Math.PI * 0.52, 99, 6, hexToRgba(crimson, 0.7), crimson, 8)
  drawFacetedGem(ctx, CX, 20, 7, 11, {
    light: '#fecdd3', mid: crimson, dark: '#450a0a', glow: crimson, shape: 'kite'
  })
  drawCrestPlaque(ctx, {
    y: 217, halfW: 30, halfH: 10.5, light: hornGray, mid: darkMetal, dark: '#09090b',
    gemMid: crimson, gemLight: '#fecdd3'
  })
}
