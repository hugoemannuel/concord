import {
  CX, CY, TAU, pt, hexToRgba, taperedArc, glowOrb, star4, star5, starFlare, fluffyCloud
} from './core.js'
import {
  drawAuraHalo, drawPaintedMist, drawBeveledRing, drawFacetedGem,
  drawCrestPlaque, drawSymmetric, metalGrad, RING_R
} from './crest_core.js'

function drawImperialCrown(ctx, preset, phase) {
  const [gold, cream, ruby] = preset.colors
  drawAuraHalo(ctx, { color: gold, innerR: 84, outerR: 122, alpha: 0.45 })

  // Ramos de louro dourados simétricos subindo pelas laterais
  drawSymmetric(ctx, (c) => {
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * 0.34 - i * 0.16
      const [lx, ly] = pt(a, 105)
      c.save()
      c.translate(lx, ly)
      c.rotate(a + 0.35)
      c.fillStyle = metalGrad(c, -5, -10, 5, 10, cream, gold, '#92400e')
      c.strokeStyle = '#451a03'
      c.lineWidth = 1.4
      c.beginPath()
      c.ellipse(0, -4, 4.5, 9.5, 0, 0, TAU)
      c.fill()
      c.stroke()
      c.restore()
    }
  })

  drawBeveledRing(ctx, {
    r: RING_R, width: 10, light: cream, mid: gold, dark: '#78350f',
    notches: 8, glowColor: gold, glowAlpha: 0.45
  })
  drawCrestPlaque(ctx, {
    y: 217, halfW: 30, halfH: 10.5, light: cream, mid: gold, dark: '#78350f',
    gemMid: ruby, gemLight: '#fecdd3', ph: phase
  })

  // Coroa imperial esculpida apoiada no topo (y = 8..44)
  ctx.save()
  ctx.translate(CX, 30)
  // Forro de veludo carmesim arredondado atrás dos arcos
  const vg = ctx.createRadialGradient(0, -4, 2, 0, 0, 28)
  vg.addColorStop(0, '#ef4444')
  vg.addColorStop(0.65, '#991b1b')
  vg.addColorStop(1, '#450a0a')
  ctx.fillStyle = vg
  ctx.strokeStyle = '#450a03'
  ctx.lineWidth = 1.8
  ctx.beginPath()
  ctx.ellipse(0, 1, 29, 17, 0, Math.PI, TAU)
  ctx.fill()
  ctx.stroke()

  // Corpo frontal dourado com 5 pontas curvas + pérolas no ápice
  const cg = metalGrad(ctx, -40, -18, 40, 14, cream, gold, '#b45309')
  ctx.fillStyle = cg
  ctx.strokeStyle = '#451a03'
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.moveTo(-36, 12)
  ctx.quadraticCurveTo(-40, -2, -42, -11)
  ctx.quadraticCurveTo(-28, 2, -21, -13)
  ctx.quadraticCurveTo(-10, 1, 0, -20)
  ctx.quadraticCurveTo(10, 1, 21, -13)
  ctx.quadraticCurveTo(28, 2, 42, -11)
  ctx.quadraticCurveTo(40, -2, 36, 12)
  ctx.quadraticCurveTo(0, 18, -36, 12)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // Pérolas nos picos da coroa
  for (const [px, py, pr] of [[-42, -12, 3.3], [-21, -14, 3.6], [0, -21, 4.4], [21, -14, 3.6], [42, -12, 3.3]]) {
    ctx.fillStyle = '#ffffff'
    ctx.strokeStyle = '#78350f'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.arc(px, py, pr, 0, TAU)
    ctx.fill()
    ctx.stroke()
  }

  // Faixa da base da coroa + gemas facetadas (rubi, safira, esmeralda)
  ctx.strokeStyle = '#78350f'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(-34, 5)
  ctx.quadraticCurveTo(0, 11, 34, 5)
  ctx.stroke()
  drawFacetedGem(ctx, 0, 5, 6, 7.2, { light: '#fecdd3', mid: ruby, dark: '#450a0a', glow: ruby, ph: phase })
  drawFacetedGem(ctx, -18, 4, 4, 5, { light: '#bae6fd', mid: '#2563eb', dark: '#1e3a8a', ph: phase })
  drawFacetedGem(ctx, 18, 4, 4, 5, { light: '#bbf7d0', mid: '#16a34a', dark: '#14532d', ph: phase })
  ctx.restore()

  starFlare(ctx, CX + 44, 14, 10, phase, cream, '#ffffff')
  starFlare(ctx, CX - 42, 16, 8, -phase, cream, '#ffffff')
}

function drawMoonStars(ctx, preset, phase) {
  const [gold, cream, amber] = preset.colors
  drawAuraHalo(ctx, { color: '#38bdf8', innerR: 84, outerR: 122, alpha: 0.42 })
  drawBeveledRing(ctx, {
    r: RING_R, width: 9.5, light: '#93c5fd', mid: '#1e3a8a', dark: '#0f172a',
    glowColor: gold, glowAlpha: 0.38
  })
  // Filete dourado interno e arcos estelares
  taperedArc(ctx, -Math.PI * 0.2, Math.PI * 1.1, 102, 7, hexToRgba(gold, 0.85), gold, 10)

  // Grande Lua Crescente esculpida no quadrante superior esquerdo
  ctx.save()
  ctx.translate(48, 48)
  ctx.rotate(-0.62)
  glowOrb(ctx, 0, 0, 34, cream, gold, 0.65)
  const mg = metalGrad(ctx, -20, -24, 20, 24, cream, gold, amber)
  ctx.fillStyle = mg
  ctx.strokeStyle = '#78350f'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(0, 0, 27, -Math.PI * 0.52, Math.PI * 0.52, false)
  ctx.bezierCurveTo(6, 14, 6, -14, Math.cos(-Math.PI * 0.52) * 27, Math.sin(-Math.PI * 0.52) * 27)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.restore()

  // Fio de constelação e estrelas facetadas no arco direito e base
  const starPts = [
    [186, 48, 12], [208, 86, 8.5], [206, 152, 10], [166, 204, 11], [94, 214, 8], [40, 170, 9]
  ]
  ctx.strokeStyle = hexToRgba(cream, 0.45)
  ctx.lineWidth = 1.4
  ctx.beginPath()
  starPts.forEach(([sx, sy], i) => (i === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy)))
  ctx.stroke()

  starPts.forEach(([sx, sy, sr], i) => {
    const pulse = 0.75 + 0.25 * Math.sin(phase * 2 + i * 1.3)
    starFlare(ctx, sx, sy, sr * pulse, phase * 0.25 + i, gold, '#ffffff')
    if (i % 2 === 0) star5(ctx, sx, sy, sr * 0.45, i, cream)
  })
}

function drawCelestialGate(ctx, preset, phase) {
  const [ivory, lilac, gold] = preset.colors
  const pulse = 0.5 + 0.5 * Math.sin(phase)
  drawAuraHalo(ctx, { color: lilac, innerR: 84, outerR: 124, alpha: 0.48 + pulse * 0.14 })
  drawPaintedMist(ctx, phase, { primary: ivory, secondary: lilac, count: 6, baseR: 98, spread: 14, alpha: 0.45 })
  drawBeveledRing(ctx, {
    r: RING_R, width: 9.5, light: '#ffffff', mid: lilac, dark: '#3b0764',
    glowColor: ivory, glowAlpha: 0.48
  })

  // Colunas celestiais marmorizadas nos dois flancos
  drawSymmetric(ctx, (c) => {
    const colG = metalGrad(c, 16, 76, 30, 166, '#ffffff', '#e9d5ff', '#6b21a8')
    c.fillStyle = colG
    c.strokeStyle = '#3b0764'
    c.lineWidth = 1.8
    c.beginPath()
    c.roundRect(14, 78, 13, 84, 3)
    c.fill()
    c.stroke()
    // Capitel e base dourados da coluna
    c.fillStyle = gold
    c.beginPath()
    c.roundRect(11, 72, 19, 8, 2.5)
    c.roundRect(11, 158, 19, 8, 2.5)
    c.fill()
    c.stroke()
  })

  // Arco ogival celestial coroando o topo + estrela solar de 8 pontas
  ctx.save()
  ctx.strokeStyle = '#4c1d95'
  ctx.lineWidth = 10
  ctx.beginPath()
  ctx.arc(CX, CY, 106, -Math.PI * 0.86, -Math.PI * 0.14)
  ctx.stroke()
  ctx.strokeStyle = metalGrad(ctx, 40, 14, 200, 30, '#ffffff', gold, '#d97706')
  ctx.lineWidth = 6
  ctx.stroke()
  ctx.restore()

  starFlare(ctx, CX, 16, 17 + pulse * 3, phase * 0.5, gold, '#ffffff')
  star4(ctx, CX, 16, 11, Math.PI / 4 + phase * 0.5, ivory, 0.95)

  // Nuvens etéreas abraçando a base
  fluffyCloud(ctx, 56, 204, 1.05, '#ffffff', '#e9d5ff', '#6b21a8')
  fluffyCloud(ctx, 184, 204, 1.05, '#ffffff', '#e9d5ff', '#6b21a8')
  drawFacetedGem(ctx, CX, 217, 7, 9.5, { light: '#ffffff', mid: gold, dark: '#78350f', glow: gold, ph: phase })
}

function drawCrossedSwords(ctx, preset) {
  const [silver, steel, gold] = preset.colors
  drawAuraHalo(ctx, { color: gold, innerR: 84, outerR: 120, alpha: 0.34 })

  // Duas espadas medievais cruzadas em X (pontas nos cantos superiores, punhos visíveis nos inferiores)
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(CX, CY)
    ctx.rotate(side * Math.PI * 0.25)

    // Lâmina superior longa saindo do anel até a diagonal externa (sem cortar na borda)
    ctx.strokeStyle = '#09090b'
    ctx.lineWidth = 2.2
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(-7, -92)
    ctx.lineTo(-6, -134)
    ctx.lineTo(0, -148)
    ctx.lineTo(6, -134)
    ctx.lineTo(7, -92)
    ctx.closePath()
    ctx.fillStyle = steel
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = silver
    ctx.beginPath()
    ctx.moveTo(-5.8, -92)
    ctx.lineTo(-5.2, -134)
    ctx.lineTo(0, -147)
    ctx.lineTo(0, -92)
    ctx.closePath()
    ctx.fill()

    // Sulco central (fuller)
    ctx.strokeStyle = '#334155'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(0, -96)
    ctx.lineTo(0, -136)
    ctx.stroke()

    // Empunhadura e guarda dourada bem visíveis no quadrante inferior oposto (fora de r=96.5)
    ctx.fillStyle = '#451a03'
    ctx.strokeStyle = '#09090b'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.roundRect(-4.5, 102, 9, 25, 2.5)
    ctx.fill()
    ctx.stroke()

    // Guarda cruzada ornamentada
    ctx.fillStyle = metalGrad(ctx, -20, 96, 20, 106, '#fef08a', gold, '#78350f')
    ctx.beginPath()
    ctx.moveTo(-21, 97)
    ctx.quadraticCurveTo(0, 106, 21, 97)
    ctx.lineTo(18, 105)
    ctx.quadraticCurveTo(0, 111, -18, 105)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    // Pomo dourado com gema rubi
    ctx.fillStyle = gold
    ctx.beginPath()
    ctx.arc(0, 132, 7.5, 0, TAU)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#ef4444'
    ctx.beginPath()
    ctx.arc(0, 132, 3.4, 0, TAU)
    ctx.fill()
    ctx.restore()
  }

  drawBeveledRing(ctx, {
    r: RING_R, width: 10, light: silver, mid: steel, dark: '#0f172a',
    notches: 8, rivets: 4, glowColor: gold, glowAlpha: 0.3
  })
  drawCrestPlaque(ctx, {
    y: 217, halfW: 28, halfH: 10, light: '#fef08a', mid: gold, dark: '#78350f',
    gemMid: '#ef4444', gemLight: '#fecdd3'
  })
}

function drawCrystalStaff(ctx, preset) {
  const [purple, cyan, gold] = preset.colors
  drawAuraHalo(ctx, { color: purple, innerR: 86, outerR: 124, alpha: 0.44 })

  // Haste curva do cajado arcano contornando o flanco esquerdo até o topo
  ctx.save()
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 10
  ctx.beginPath()
  ctx.arc(CX, CY, 104, Math.PI * 0.56, Math.PI * 1.46)
  ctx.stroke()
  ctx.strokeStyle = metalGrad(ctx, 18, 40, 60, 200, '#92400e', '#451a03', '#1c1917')
  ctx.lineWidth = 6.5
  ctx.stroke()
  // Espiral dourada enrolada no cajado
  ctx.strokeStyle = gold
  ctx.lineWidth = 2.2
  ctx.setLineDash([7, 9])
  ctx.stroke()
  ctx.restore()

  drawBeveledRing(ctx, {
    r: RING_R, width: 9.5, light: gold, mid: '#6d28d9', dark: '#1e1b4b',
    glowColor: cyan, glowAlpha: 0.42
  })

  // Cabeça do cajado no topo com garras douradas segurando grande cristal arcano
  glowOrb(ctx, CX, 24, 24, '#ffffff', purple, 0.85)
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.fillStyle = metalGrad(ctx, CX, 16, CX + side * 24, 42, '#fef08a', gold, '#78350f')
    ctx.strokeStyle = '#09090b'
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.moveTo(CX + side * 6, 36)
    ctx.quadraticCurveTo(CX + side * 24, 30, CX + side * 16, 11)
    ctx.quadraticCurveTo(CX + side * 14, 26, CX + side * 4, 30)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }
  drawFacetedGem(ctx, CX, 22, 11, 16, {
    light: '#e0f2fe', mid: purple, dark: '#312e81', glow: cyan, shape: 'hex'
  })

  // Cristais secundários na lateral direita e base
  drawFacetedGem(ctx, 214, 90, 7, 12, { light: '#ffffff', mid: cyan, dark: '#0369a1', glow: cyan, shape: 'kite' })
  drawFacetedGem(ctx, 206, 162, 6, 10, { light: '#f5d0fe', mid: purple, dark: '#3b0764', glow: purple, shape: 'diamond' })
  starFlare(ctx, CX - 20, 12, 9, 0.3, cyan, '#ffffff')
  starFlare(ctx, 218, 70, 8, 0.7, gold, '#ffffff')
}

export function drawFantasyRework(ctx, preset, phase) {
  switch (preset.motif) {
    case 'crown':
      drawImperialCrown(ctx, preset, phase)
      return true
    case 'moon_stars':
      drawMoonStars(ctx, preset, phase)
      return true
    case 'celestial_gate':
      drawCelestialGate(ctx, preset, phase)
      return true
    case 'swords':
      drawCrossedSwords(ctx, preset)
      return true
    case 'crystal_staff':
      drawCrystalStaff(ctx, preset)
      return true
    default:
      return false
  }
}
