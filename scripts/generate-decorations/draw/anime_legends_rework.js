import {
  CX, CY, TAU, pt, hexToRgba, taperedArc, glowOrb, star4
} from './core.js'
import {
  drawAuraHalo, drawBeveledRing, metalGrad, RING_R
} from './crest_core.js'
import { drawIchigoHollowRework } from './anime_legends_ichigo.js'

/** Desenha uma cauda longa da Kurama em curvas orgânicas S/C com serrilhado de pelo fino (fiel à Ref 2). */
function drawKuramaRefTail(ctx, baseA, c1A, c1R, c2A, c2R, tipA, tipR, maxW, shade = false) {
  const [bx, by] = pt(baseA, RING_R - 4)
  const [m1x, m1y] = pt(c1A, c1R)
  const [m2x, m2y] = pt(c2A, c2R)
  const [tx, ty] = pt(tipA, tipR)

  const dx = tx - bx
  const dy = ty - by
  const dLen = Math.hypot(dx, dy) || 1
  const nx = -dy / dLen
  const ny = dx / dLen

  ctx.save()
  const g = ctx.createLinearGradient(bx, by, tx, ty)
  g.addColorStop(0, shade ? '#9a3412' : '#c2410c')
  g.addColorStop(0.55, shade ? '#c2410c' : '#ea580c')
  g.addColorStop(1, shade ? '#ea580c' : '#f97316')

  ctx.fillStyle = g
  ctx.strokeStyle = '#431407'
  ctx.lineWidth = 1.9
  ctx.lineJoin = 'round'
  ctx.beginPath()
  // Lado externo com 2 tufos serrilhados de pelo + curva contínua até a ponta afiada
  ctx.moveTo(bx + nx * 4, by + ny * 4)
  ctx.quadraticCurveTo(m1x + nx * maxW, m1y + ny * maxW, m2x + nx * (maxW * 0.85), m2y + ny * (maxW * 0.85))
  ctx.lineTo(m2x + nx * (maxW * 1.15), m2y + ny * (maxW * 1.15) - 3)
  ctx.quadraticCurveTo((m2x + tx) * 0.5 + nx * (maxW * 0.45), (m2y + ty) * 0.5 + ny * (maxW * 0.45), tx, ty)
  // Lado interno curvando de volta suavemente à base
  ctx.quadraticCurveTo((m2x + tx) * 0.5 - nx * (maxW * 0.35), (m2y + ty) * 0.5 - ny * (maxW * 0.35), m2x - nx * (maxW * 0.72), m2y - ny * (maxW * 0.72))
  ctx.quadraticCurveTo(m1x - nx * (maxW * 0.65), m1y - ny * (maxW * 0.65), bx - nx * 4, by - ny * 4)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // Traços finos de pelagem da Kurama acompanhando a curva da cauda
  ctx.strokeStyle = '#7c2d12'
  ctx.lineWidth = 1.2
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo((bx + m1x) * 0.5, (by + m1y) * 0.5)
  ctx.quadraticCurveTo(m2x, m2y, (m2x + tx) * 0.55, (m2y + ty) * 0.55)
  ctx.stroke()
  ctx.restore()
}

function drawKuramaFrame(ctx, preset, phase) {
  const [orange, gold] = preset.colors
  drawAuraHalo(ctx, { color: orange, innerR: 84, outerR: 124, alpha: 0.48 })

  // 9 caudas longas e sinuosas da Kurama abraçando laterais e cantos diagonais (curvas orgânicas em S)
  const sw = (i) => Math.sin(phase * 2 + i * 0.75) * 0.055
  const backTails = [
    [Math.PI * 0.96, Math.PI * 1.12, 114, Math.PI * 1.28, 126, Math.PI * 1.38, 130, 11],
    [Math.PI * 0.84, Math.PI * 0.98, 116, Math.PI * 1.14, 123, Math.PI * 1.24, 126, 11.5],
    [Math.PI * 0.04, -Math.PI * 0.12, 114, -Math.PI * 0.28, 126, -Math.PI * 0.38, 130, 11],
    [Math.PI * 0.16, -Math.PI * 0.02, 116, -Math.PI * 0.14, 123, -Math.PI * 0.24, 126, 11.5]
  ]
  backTails.forEach(([ba, c1a, c1r, c2a, c2r, ta, tr, w], i) => {
    const s = sw(i)
    drawKuramaRefTail(ctx, ba, c1a + s * 0.4, c1r, c2a + s * 0.8, c2r, ta + s, tr, w, true)
  })

  const frontTails = [
    [Math.PI * 0.72, Math.PI * 0.86, 115, Math.PI * 1.02, 120, Math.PI * 1.14, 120, 12],
    [Math.PI * 0.61, Math.PI * 0.71, 114, Math.PI * 0.80, 124, Math.PI * 0.86, 128, 11.5],
    [Math.PI * 0.50, Math.PI * 0.42, 112, Math.PI * 0.32, 116, Math.PI * 0.24, 118, 11],
    [Math.PI * 0.39, Math.PI * 0.29, 114, Math.PI * 0.20, 124, Math.PI * 0.14, 128, 11.5],
    [Math.PI * 0.28, Math.PI * 0.14, 115, -Math.PI * 0.02, 120, -Math.PI * 0.14, 120, 12]
  ]
  frontTails.forEach(([ba, c1a, c1r, c2a, c2r, ta, tr, w], i) => {
    const s = sw(i + 4)
    drawKuramaRefTail(ctx, ba, c1a + s * 0.4, c1r, c2a + s * 0.8, c2r, ta + s, tr, w, false)
  })

  // Anel limpo de chakra laranja-fogo da Kurama
  drawBeveledRing(ctx, {
    r: RING_R, width: 9.5, light: gold, mid: '#ea580c', dark: '#7c2d12',
    glowColor: orange, glowAlpha: 0.48
  })
  taperedArc(ctx, phase, 2.2, 100, 7, hexToRgba(gold, 0.72), orange, 10)

  // Orelhas da Kurama com tufos na base e interior PRETO característico (Ref 2)
  for (const s of [-1, 1]) {
    ctx.save()
    ctx.translate(CX + s * 54, 29)
    ctx.rotate(s * 0.44 + Math.sin(phase) * 0.04)
    ctx.fillStyle = '#ea580c'
    ctx.strokeStyle = '#431407'
    ctx.lineWidth = 2.1
    ctx.beginPath()
    ctx.moveTo(-13, 12)
    ctx.lineTo(-16, 2)
    ctx.lineTo(-10, -1)
    ctx.quadraticCurveTo(-8, -16, s * 3, -31)
    ctx.quadraticCurveTo(11, -15, 11, 0)
    ctx.lineTo(16, 2)
    ctx.lineTo(13, 12)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = '#18181b'
    ctx.beginPath()
    ctx.moveTo(-5.5, 8)
    ctx.quadraticCurveTo(-4, -8, s * 2, -23)
    ctx.quadraticCurveTo(5.5, -8, 5.5, 8)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }

  for (let i = 0; i < 6; i++) {
    const [sx, sy] = pt((i / 6) * TAU + phase * 0.5, 108)
    glowOrb(ctx, sx, sy, 4.5, '#ffffff', gold, 0.8)
  }
}

function drawCrossSword(ctx, { hiltCol, diamondCol, bladeLight, bladeDark, hamonCol, tsubaKind, metalCol, midBand, tassels, lenTop, lenHilt, bendDir = 1 }) {
  ctx.save()
  ctx.scale(bendDir, 1)
  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 1.9
  ctx.lineJoin = 'round'

  // Lâmina katana de gume único: dorso côncavo (mune) contínuo até a ponta e fio convexo (ha) com kissaki assimétrica
  const midY = -88 - (lenTop - 88) * 0.52
  const kY = -lenTop + 13
  ctx.beginPath()
  ctx.moveTo(-3.2, -88)
  ctx.quadraticCurveTo(-5.8, midY, -14.5, -lenTop)
  ctx.quadraticCurveTo(-8.2, kY + 4, -5.6, kY)
  ctx.quadraticCurveTo(0.8, midY, 3.2, -88)
  ctx.closePath()
  ctx.fillStyle = bladeDark
  ctx.fill()
  ctx.stroke()

  // Face iluminada do gume (ha) + bevel da kissaki
  ctx.fillStyle = bladeLight
  ctx.beginPath()
  ctx.moveTo(-0.4, -88)
  ctx.quadraticCurveTo(-2.6, midY, -14.5, -lenTop)
  ctx.quadraticCurveTo(-8.2, kY + 4, -5.6, kY)
  ctx.quadraticCurveTo(0.8, midY, 3.2, -88)
  ctx.closePath()
  ctx.fill()

  // Linha de têmpera (hamon) acompanhando apenas o gume único
  ctx.strokeStyle = hamonCol
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(1.1, -90)
  ctx.quadraticCurveTo(-1.2, midY, -6.4, kY + 1)
  ctx.stroke()

  // Cabo fino de katana (tsuka) + kashira metálica na diagonal oposta (fora do anel)
  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 1.9
  ctx.fillStyle = hiltCol
  ctx.beginPath(); ctx.roundRect(-3.6, 102, 7.2, lenHilt, 2); ctx.fill(); ctx.stroke()
  if (diamondCol) {
    ctx.fillStyle = diamondCol
    for (let dy = 107; dy <= 98 + lenHilt; dy += 5.2) {
      ctx.beginPath()
      ctx.moveTo(0, dy - 1.7); ctx.lineTo(2.3, dy); ctx.lineTo(0, dy + 1.7); ctx.lineTo(-2.3, dy)
      ctx.closePath(); ctx.fill()
    }
  }
  if (midBand) {
    ctx.fillStyle = metalCol
    ctx.fillRect(-3.9, 114, 7.8, 5)
    ctx.strokeRect(-3.9, 114, 7.8, 5)
  }

  // Tsuba fiel
  ctx.fillStyle = metalGrad(ctx, -14, 93, 14, 109, '#fef08a', metalCol, '#78350f')
  if (tsubaKind === 'clover') {
    for (const [tx, ty] of [[0, 96.5], [-6, 102], [6, 102]]) {
      ctx.beginPath(); ctx.arc(tx, ty, 5.1, 0, TAU); ctx.fill(); ctx.stroke()
    }
  } else {
    ctx.beginPath(); ctx.ellipse(0, 101, 12.2, 4.6, 0, 0, TAU); ctx.fill(); ctx.stroke()
  }

  if (tassels) {
    ctx.strokeStyle = '#991b1b'; ctx.lineWidth = 2.3
    ctx.beginPath()
    ctx.moveTo(-2, 103); ctx.lineTo(-14, 115)
    ctx.moveTo(-1, 104); ctx.lineTo(-10, 119)
    ctx.stroke()
  }

  ctx.fillStyle = metalCol
  ctx.beginPath(); ctx.roundRect(-4.2, 102 + lenHilt, 8.4, 4.8, 2); ctx.fill(); ctx.stroke()
  ctx.restore()
}

function drawWadoCenterBase(ctx, steel) {
  // Espada da boca (Wado Ichimonji branca) com afinamento real (taper), sori suave e kissaki nítida
  ctx.save()
  ctx.translate(CX, 217)
  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 1.45
  ctx.lineJoin = 'round'

  // Cabo (tsuka) inclinado suavemente acompanhando o sori sutil da lâmina
  ctx.save()
  ctx.translate(-19, 0)
  ctx.rotate(0.032)
  ctx.translate(19, 0)

  const tsukaGrad = ctx.createLinearGradient(0, -3.5, 0, 3.5)
  tsukaGrad.addColorStop(0, '#ffffff')
  tsukaGrad.addColorStop(0.55, '#e2e8f0')
  tsukaGrad.addColorStop(1, '#cbd5e1')
  ctx.fillStyle = tsukaGrad
  ctx.beginPath(); ctx.roundRect(-53, -3.4, 33, 6.8, 1.8); ctx.fill(); ctx.stroke()

  ctx.fillStyle = '#09090b'
  for (let x = -48; x <= -23; x += 5) {
    ctx.beginPath()
    ctx.moveTo(x, -2.1); ctx.lineTo(x + 1.8, 0); ctx.lineTo(x, 2.1); ctx.lineTo(x - 1.8, 0)
    ctx.closePath(); ctx.fill()
  }

  ctx.fillStyle = metalGrad(ctx, -57, -4, -52, 4, '#f8fafc', '#64748b', '#1e293b')
  ctx.beginPath(); ctx.roundRect(-56.5, -3.7, 4, 7.4, 1.5); ctx.fill(); ctx.stroke()
  ctx.fillStyle = metalGrad(ctx, -23, -4, -19, 4, '#f8fafc', '#64748b', '#1e293b')
  ctx.beginPath(); ctx.roundRect(-22.5, -3.6, 3, 7.2, 1); ctx.fill(); ctx.stroke()
  ctx.restore()

  // Tsuba esguia metálica com reflexo + habaki
  ctx.fillStyle = metalGrad(ctx, -22, -10, -16, 10, '#f8fafc', '#64748b', '#1e293b')
  ctx.beginPath(); ctx.ellipse(-19, 0, 3.2, 9.5, 0, 0, TAU); ctx.fill(); ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'
  ctx.lineWidth = 0.85
  ctx.beginPath(); ctx.arc(-19.5, -2.5, 4.2, -1.9, -0.5); ctx.stroke()

  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 1.45
  ctx.fillStyle = metalGrad(ctx, -16.2, -3.1, -11.5, 3.1, '#f8fafc', '#cbd5e1', '#64748b')
  ctx.fillRect(-16.2, -3.1, 4.7, 6.2)
  ctx.strokeRect(-16.2, -3.1, 4.7, 6.2)

  // Lâmina katana com afinamento (5.7px -> 4.2px), dorso contínuo em sori suave e kissaki afiada
  const traceBlade = () => {
    ctx.beginPath()
    ctx.moveTo(-11.5, -2.9)
    ctx.quadraticCurveTo(28, -2.8, 68, -5.6)
    ctx.quadraticCurveTo(63.5, -1.8, 57, -0.3)
    ctx.quadraticCurveTo(28, 2.3, -11.5, 2.8)
    ctx.closePath()
  }
  traceBlade()
  ctx.fillStyle = metalGrad(ctx, -12, -7, 68, 4, '#94a3b8', '#475569', '#1e293b')
  ctx.fill()

  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.moveTo(-11.5, -0.3)
  ctx.quadraticCurveTo(28, -0.3, 57, -2.6)
  ctx.lineTo(68, -5.6)
  ctx.quadraticCurveTo(63.5, -1.8, 57, -0.3)
  ctx.quadraticCurveTo(28, 2.3, -11.5, 2.8)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = steel
  ctx.lineWidth = 1.0
  ctx.beginPath()
  ctx.moveTo(-10, 1.2)
  ctx.quadraticCurveTo(28, 1.0, 55.5, -1.2)
  ctx.stroke()

  ctx.strokeStyle = 'rgba(71, 85, 105, 0.65)'
  ctx.lineWidth = 0.85
  ctx.beginPath(); ctx.moveTo(57, -2.6); ctx.lineTo(57, -0.3); ctx.stroke()

  ctx.strokeStyle = '#09090b'
  ctx.lineWidth = 1.45
  traceBlade()
  ctx.stroke()
  ctx.restore()
}

function drawZoroFrame(ctx, preset, phase) {
  const [emerald, steel, hakiPurple] = preset.colors
  drawAuraHalo(ctx, { color: emerald, innerR: 84, outerR: 124, alpha: 0.46 })

  // 2 espadas laterais (braços: Enma roxa à esq, Sandai Kitetsu vermelha à dir) + Wado Ichimonji na base (boca)
  ctx.save(); ctx.translate(CX, CY); ctx.rotate(-Math.PI * 0.25)
  drawCrossSword(ctx, {
    hiltCol: '#6d28d9', diamondCol: '#fde047', bladeLight: '#e9d5ff', bladeDark: '#3b0764',
    hamonCol: '#c084fc', tsubaKind: 'clover', metalCol: '#facc15', tassels: true, lenTop: 148, lenHilt: 27, bendDir: -1
  })
  ctx.restore()

  ctx.save(); ctx.translate(CX, CY); ctx.rotate(Math.PI * 0.25)
  drawCrossSword(ctx, {
    hiltCol: '#881337', diamondCol: '#09090b', bladeLight: '#f8fafc', bladeDark: '#475569',
    hamonCol: '#fca5a5', tsubaKind: 'round', metalCol: '#d97706', midBand: true, lenTop: 148, lenHilt: 27, bendDir: 1
  })
  ctx.restore()

  drawBeveledRing(ctx, {
    r: RING_R, width: 10.5, light: '#a7f3d0', mid: '#15803d', dark: '#052e16',
    glowColor: emerald, glowAlpha: 0.48
  })

  // Bandana verde-escura amarrada no topo com pontas esvoaçando
  ctx.save()
  ctx.strokeStyle = '#052e16'
  ctx.lineWidth = 14
  ctx.lineCap = 'round'
  ctx.beginPath(); ctx.arc(CX, CY, RING_R, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke()
  const wave = Math.sin(phase * 2) * 3
  ctx.fillStyle = '#14532d'; ctx.strokeStyle = '#09090b'; ctx.lineWidth = 1.6
  for (const [dy, len] of [[-4, 24], [5, 19]]) {
    ctx.beginPath()
    ctx.moveTo(192, 46 + dy)
    ctx.quadraticCurveTo(212, 42 + dy + wave, 220, 48 + dy + wave + len * 0.35)
    ctx.quadraticCurveTo(206, 54 + dy, 188, 52 + dy)
    ctx.closePath(); ctx.fill(); ctx.stroke()
  }
  ctx.restore()

  taperedArc(ctx, phase, 1.8, 104, 11, hexToRgba(emerald, 0.85), emerald, 12)
  taperedArc(ctx, phase + Math.PI, 1.6, 104, 10, hexToRgba(hakiPurple, 0.82), hakiPurple, 12)

  drawWadoCenterBase(ctx, steel)

  // 3 brincos dourados pendentes maiores e bem destacados no flanco esquerdo
  for (let e = 0; e < 3; e++) {
    const ey = 96 + e * 18
    ctx.strokeStyle = '#09090b'; ctx.lineWidth = 3.4
    ctx.beginPath(); ctx.arc(16, ey - 7, 3.4, 0, TAU); ctx.stroke()
    ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 1.9
    ctx.stroke()

    const eg = metalGrad(ctx, 11, ey - 4, 21, ey + 11, '#fef9c3', '#facc15', '#b45309')
    ctx.fillStyle = eg; ctx.strokeStyle = '#451a03'; ctx.lineWidth = 1.6
    ctx.beginPath(); ctx.ellipse(16, ey + 3.5, 4.6, 8.4, 0, 0, TAU); ctx.fill(); ctx.stroke()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath(); ctx.arc(14.3, ey + 0.5, 1.3, 0, TAU); ctx.fill()
  }

  for (let i = 0; i < 6; i++) {
    const [sx, sy] = pt((i / 6) * TAU + phase, 109)
    star4(ctx, sx, sy, 6.5, phase + i, i % 2 ? emerald : '#d8b4fe', 0.92)
  }
}

export function drawAnimeLegendsRework(ctx, preset, phase) {
  switch (preset.motif) {
    case 'naruto_kurama':
      drawKuramaFrame(ctx, preset, phase)
      return true
    case 'zoro_swords':
      drawZoroFrame(ctx, preset, phase)
      return true
    case 'ichigo_hollow':
      drawIchigoHollowRework(ctx, preset, phase)
      return true
    default:
      return false
  }
}
