import { CX, CY, TAU, hexToRgba } from './core.js'
import {
  drawSymmetric, drawAuraHalo, drawPaintedMist, drawBeveledRing,
  drawFacetedGem, drawCrestPlaque, drawSculptedWing, metalGrad, RING_R
} from './crest_core.js'
import {
  drawBoneJaw, drawCurlingTentacle, drawVoluteScroll,
  drawRibbedFeatherWing, drawCannon, drawSilkTassel, drawEnergySpark
} from './crest_ornaments.js'

/** Print #0: Império Rubro (asas carmesim/ouro, volutas, glifos rubros e borlas de seda). */
function drawImperioRubro(ctx, ph) {
  const pulse = 0.5 + 0.5 * Math.sin(ph)
  drawAuraHalo(ctx, { color: '#e11d48', innerR: 84, outerR: 124, alpha: 0.58 })
  drawPaintedMist(ctx, ph, { primary: '#dc2626', secondary: '#fb7185', count: 8, baseR: 97, spread: 18, alpha: 0.56 })

  // Arco dourado gravado e medalhão traseiro no topo + glifos rubros flutuantes nas laterais
  ctx.save()
  const topG = ctx.createRadialGradient(CX, 22, 4, CX, 22, 34)
  topG.addColorStop(0, '#fde047')
  topG.addColorStop(0.45, '#ef4444')
  topG.addColorStop(1, 'rgba(127,29,29,0)')
  ctx.fillStyle = topG
  ctx.beginPath()
  ctx.arc(CX, 28, 30, Math.PI, TAU)
  ctx.fill()
  ctx.restore()

  drawSymmetric(ctx, (c) => {
    // Glifo vertical rúnico brilhante na névoa externa
    c.save()
    c.globalCompositeOperation = 'lighter'
    c.strokeStyle = hexToRgba('#fb7185', 0.72 + pulse * 0.25)
    c.lineWidth = 2.4
    c.beginPath()
    c.moveTo(230, 96); c.lineTo(230, 116)
    c.moveTo(225, 102); c.lineTo(235, 102)
    c.moveTo(226, 110); c.lineTo(234, 112)
    c.stroke()
    c.restore()

    // Pontas douradas da coroa superior + asas carmesim curvadas com garras douradas
    drawSculptedWing(c, [[132, 24], [152, 6], [160, 24], [142, 32]], {
      light: '#fef08a', mid: '#d97706', dark: '#451a03'
    })
    drawSculptedWing(c, [[186, 44], [228, 36, 238, 56], [236, 88, 214, 104], [198, 96]], {
      light: '#fef08a', mid: '#dc2626', dark: '#450a0a', energy: '#f43f5e'
    })
    drawSculptedWing(c, [[218, 54], [238, 44], [232, 70], [214, 68]], {
      light: '#fef9c3', mid: '#d97706', dark: '#451a03'
    })
    // Ombreiras laterais chanfradas + volutas barrocas no meio
    drawSculptedWing(c, [[208, 120], [234, 142], [218, 182], [196, 168]], {
      light: '#fde68a', mid: '#92400e', dark: '#291005'
    })
    drawVoluteScroll(c, 218, 108, 8, -1, { light: '#fef08a', mid: '#b45309', dark: '#451a03' })
    // Presas/chifres inferiores e borlas de seda carmesim
    drawSilkTassel(c, 162, 222, 16, Math.sin(ph) * 2.2, { color: '#dc2626', dark: '#7f1d1d', gold: '#facc15' })
    drawSculptedWing(c, [[176, 210], [202, 192], [194, 218], [172, 222]], {
      light: '#fef08a', mid: '#b45309', dark: '#451a03'
    })
  })
  drawVoluteScroll(ctx, 140, 24, 7.5, -1, { light: '#fef08a', mid: '#d97706', dark: '#451a03' })
  drawVoluteScroll(ctx, 100, 24, 7.5, 1, { light: '#fef08a', mid: '#d97706', dark: '#451a03' })

  drawBeveledRing(ctx, {
    r: RING_R, width: 10.5, light: '#fde68a', mid: '#b45309', dark: '#451a03',
    glowColor: '#ef4444', glowAlpha: 0.45
  })
  drawCrestPlaque(ctx, {
    y: 217, halfW: 32, halfH: 11.5, light: '#fde68a', mid: '#b45309', dark: '#451a03',
    inner: '#060609', wings: false, ph
  })
  drawEnergySpark(ctx, CX, 19, 6 + pulse * 2.5, '#fbbf24', 0.85)
}

/** Print #1: Vazio Crescente (grandes crescentes champagne-ouro + orbes violetas e base flor-de-lis). */
function drawVazioCrescente(ctx, ph) {
  const pulse = 0.5 + 0.5 * Math.sin(ph)
  drawAuraHalo(ctx, { color: '#a855f7', innerR: 84, outerR: 124, alpha: 0.52 })

  drawSymmetric(ctx, (c) => {
    // Leque inferior de energia roxa
    c.fillStyle = hexToRgba('#7e22ce', 0.42)
    c.beginPath()
    c.moveTo(CX, 204)
    c.quadraticCurveTo(194, 230, 194, 186)
    c.lineTo(CX, 182)
    c.closePath()
    c.fill()

    // Cavidade luminosa com orbe plasma magenta-violeta dentro do crescente
    const og = c.createRadialGradient(224, 120, 3, 224, 120, 26)
    og.addColorStop(0, '#fae8ff')
    og.addColorStop(0.28, '#d946ef')
    og.addColorStop(0.68, '#7e22ce')
    og.addColorStop(1, 'rgba(46,16,101,0)')
    c.fillStyle = og
    c.beginPath()
    c.arc(224, 120, 26, 0, TAU)
    c.fill()

    // Lâmina gigante em lua crescente champagne-bronze com nervuras gravadas
    c.beginPath()
    c.moveTo(154, 8)
    c.bezierCurveTo(232, 28, 240, 114, 224, 178)
    c.lineTo(198, 176)
    c.bezierCurveTo(218, 142, 218, 62, 154, 8)
    c.closePath()
    c.fillStyle = metalGrad(c, 150, 8, 235, 178, '#fef3c7', '#9a7144', '#2e1065')
    c.fill()
    c.lineWidth = 2
    c.strokeStyle = '#09090b'
    c.stroke()

    // Sulcos de pena na ponta superior do crescente
    c.strokeStyle = hexToRgba('#fef3c7', 0.65)
    c.lineWidth = 1.2
    c.beginPath()
    c.moveTo(172, 24); c.quadraticCurveTo(196, 42, 208, 62)
    c.moveTo(184, 36); c.quadraticCurveTo(208, 58, 216, 78)
    c.stroke()

    // Base alada violeta + garra dourada segurando o plasma
    drawSculptedWing(c, [[174, 200], [206, 182], [198, 222], [154, 226]], {
      light: '#f5d0fe', mid: '#7e22ce', dark: '#2e1065', energy: '#d946ef'
    })
  })

  drawBeveledRing(ctx, {
    r: RING_R, width: 8, light: '#fef3c7', mid: '#b48a5a', dark: '#3b0764',
    glowColor: '#d946ef', glowAlpha: 0.45
  })
  // Flor-de-lis rose-bronze inferior + estrela diamante rosa-rubi
  drawSymmetric(ctx, (c) => {
    drawSculptedWing(c, [[CX, 212], [138, 212], [134, 230], [CX, 236]], {
      light: '#fde68a', mid: '#a16207', dark: '#3b0764'
    })
  })
  drawFacetedGem(ctx, CX, 222, 7.5, 11, {
    light: '#fae8ff', mid: '#ec4899', dark: '#4c0519', glow: '#f472b6', shape: 'diamond', ph
  })
  drawEnergySpark(ctx, 16, 120, 7 + pulse * 3, '#f0abfc', 0.92)
  drawEnergySpark(ctx, 224, 120, 7 + pulse * 3, '#f0abfc', 0.92)
}

/** Print #2: Lâmina Cósmica (asa assimétrica com nervuras metálicas, névoa violeta e placa aço). */
function drawLaminaCosmica(ctx, ph) {
  const pulse = 0.5 + 0.5 * Math.sin(ph)
  drawAuraHalo(ctx, { color: '#7c3aed', innerR: 84, outerR: 124, alpha: 0.56 })
  drawPaintedMist(ctx, ph, { primary: '#9333ea', secondary: '#38bdf8', count: 8, baseR: 97, spread: 18, alpha: 0.62 })

  // Grande asa superior assimétrica com nervuras de aço varrendo do flanco esquerdo até a ponta superior direita
  drawRibbedFeatherWing(ctx, -Math.PI * 0.96, -Math.PI * 0.28, 96, 130, 7, {
    light: '#f1f5f9', mid: '#6366f1', dark: '#1e1b4b', energy: '#e879f9', sweepDir: 1
  })
  drawSculptedWing(ctx, [[14, 88], [48, 16, 116, 14], [152, 12, 166, 18], [122, 28, 48, 76]], {
    light: '#f8fafc', mid: '#94a3b8', dark: '#1e1b4b', energy: '#a855f7'
  })

  // Asas inferiores metálicas com brilho magenta
  drawRibbedFeatherWing(ctx, Math.PI * 0.96, Math.PI * 0.65, 96, 126, 4, {
    light: '#e2e8f0', mid: '#475569', dark: '#1e1b4b', energy: '#c084fc', sweepDir: -1
  })
  drawRibbedFeatherWing(ctx, Math.PI * 0.04, Math.PI * 0.35, 96, 126, 4, {
    light: '#e2e8f0', mid: '#475569', dark: '#1e1b4b', energy: '#c084fc', sweepDir: 1
  })

  drawBeveledRing(ctx, {
    r: RING_R, width: 10, light: '#f1f5f9', mid: '#64748b', dark: '#1e1b4b',
    glowColor: '#8b5cf6', glowAlpha: 0.45
  })

  // Cluster cristalino inferior atrás da placa de aço
  drawFacetedGem(ctx, CX, 232, 8, 10, {
    light: '#e0f2fe', mid: '#7c3aed', dark: '#1e1b4b', glow: '#38bdf8', shape: 'kite', ph
  })
  drawCrestPlaque(ctx, {
    y: 217, halfW: 32, halfH: 11.5, light: '#e2e8f0', mid: '#64748b', dark: '#1e293b',
    inner: '#050508', wings: false, ph
  })
  drawEnergySpark(ctx, 140, 18, 6 + pulse * 3, '#f0abfc', 0.9)
}

/** Print #3: Kraken Abissal (tentáculos em S enrolados, sabres, presas e canhões bilgewater). */
function drawKrakenAbissal(ctx, ph) {
  const w = Math.sin(ph) * 2.5
  drawAuraHalo(ctx, { color: '#10b981', innerR: 84, outerR: 124, alpha: 0.52 })

  drawSymmetric(ctx, (c) => {
    // Tentáculo principal longo em S terminando em espiral no topo externo
    drawCurlingTentacle(c, [
      [194, 186], [230, 142], [236, 68 + w], [214, 38 + w], [198, 48 + w], [208, 60 + w]
    ], { w0: 15, cLight: '#6ee7b7', cMid: '#10b981', cDark: '#064e3b' })
    // Tentáculo médio curvado para fora
    drawCurlingTentacle(c, [
      [202, 162], [236, 138], [238, 104 - w], [222, 88 - w], [216, 100 - w]
    ], { w0: 11, cLight: '#a7f3d0', cMid: '#059669', cDark: '#022c22' })
    // Tentáculo inferior abraçando a base
    drawCurlingTentacle(c, [
      [168, 218], [202, 210], [222, 192], [212, 178]
    ], { w0: 10, cLight: '#6ee7b7', cMid: '#047857', cDark: '#022c22' })

    // Sabre/arpão metálico cruzando a lateral inferior
    drawSculptedWing(c, [[166, 204], [228, 138], [216, 182], [176, 214]], {
      light: '#e2e8f0', mid: '#475569', dark: '#0f172a', energy: '#34d399'
    })
  })

  drawBeveledRing(ctx, {
    r: RING_R, width: 9.5, light: '#e7e5e4', mid: '#78716c', dark: '#1c1917',
    glowColor: '#10b981', glowAlpha: 0.48
  })

  // Mandíbula óssea no topo + ponta de lança dourada
  drawBoneJaw(ctx, 24, 1, { width: 28, toothCount: 5, light: '#fef3c7', mid: '#d6d3d1', dark: '#57534e' })
  drawFacetedGem(ctx, CX, 14, 7.5, 11, {
    light: '#fef08a', mid: '#ca8a04', dark: '#451a03', glow: '#34d399', shape: 'kite', ph
  })

  // Brilho verde abissal central, mandíbula inferior e canhões 3D
  drawEnergySpark(ctx, CX, 216, 18, '#34d399', 0.85)
  drawBoneJaw(ctx, 230, -1, { width: 24, toothCount: 4, light: '#fef3c7', mid: '#d6d3d1', dark: '#44403c' })
  drawCannon(ctx, 74, 216, -0.45, { light: '#cbd5e1', mid: '#57534e', dark: '#1c1917', glow: '#34d399' })
  drawCannon(ctx, 166, 216, 0.45, { light: '#cbd5e1', mid: '#57534e', dark: '#1c1917', glow: '#34d399' })
}

/** Print #4: Névoa Arruinada (mandíbula óssea completa, postes góticos, lanternas, correntes e névoa verde). */
function drawNevoaArruinada(ctx, ph) {
  const pulse = 0.5 + 0.5 * Math.sin(ph)
  drawAuraHalo(ctx, { color: '#22c55e', innerR: 84, outerR: 124, alpha: 0.58 })
  drawPaintedMist(ctx, ph, { primary: '#22c55e', secondary: '#4ade80', count: 8, baseR: 97, spread: 18, alpha: 0.62 })

  // Ponta enrolada da névoa na direita superior e esquerda média
  drawCurlingTentacle(ctx, [[212, 110], [236, 68], [224, 38], [208, 46]], {
    w0: 12, cLight: '#86efac', cMid: '#16a34a', cDark: '#052e16'
  })
  drawCurlingTentacle(ctx, [[28, 148], [8, 126], [10, 102], [24, 108]], {
    w0: 10, cLight: '#86efac', cMid: '#16a34a', cDark: '#052e16'
  })

  drawSymmetric(ctx, (c) => {
    // Poste/arpão lateral alto + pilastra de armadura oliva-bronze
    drawSculptedWing(c, [[202, 78], [214, 56], [220, 84], [210, 102]], {
      light: '#bef264', mid: '#4d7c0f', dark: '#14532d'
    })
    drawSculptedWing(c, [[210, 82], [228, 92, 232, 154], [226, 192, 214, 206], [198, 196]], {
      light: '#bef264', mid: '#3f6212', dark: '#14532d', energy: '#22c55e'
    })
    drawVoluteScroll(c, 186, 62, 8, -1, { light: '#bef264', mid: '#4d7c0f', dark: '#14532d' })
    // Adaga metálica conectada ao flanco nos cantos inferiores
    drawSculptedWing(c, [[174, 212], [232, 214], [222, 222], [172, 218]], {
      light: '#e2e8f0', mid: '#475569', dark: '#0f172a'
    })
  })

  drawBeveledRing(ctx, {
    r: RING_R, width: 10, light: '#d9f99d', mid: '#65a30d', dark: '#14532d',
    glowColor: '#22c55e', glowAlpha: 0.48
  })

  // Crânio/mandíbula óssea no topo + coroa apontada
  drawBoneJaw(ctx, 23, 1, { width: 30, toothCount: 5, light: '#f5f5f4', mid: '#d6d3d1', dark: '#57534e' })
  drawFacetedGem(ctx, CX, 10, 9, 6.5, {
    light: '#ecfccb', mid: '#65a30d', dark: '#14532d', glow: '#4ade80', shape: 'hex', ph
  })

  // Corrente pendente esquerda e berloques direita na base
  ctx.save()
  ctx.strokeStyle = '#78716c'
  ctx.lineWidth = 2
  ctx.setLineDash([3, 2])
  ctx.beginPath()
  ctx.moveTo(60, 224); ctx.quadraticCurveTo(72, 238, 92, 234)
  ctx.stroke()
  ctx.setLineDash([])
  for (const [bx, by, r] of [[176, 224, 2.2], [180, 230, 2.6], [178, 236, 2.0]]) {
    ctx.fillStyle = '#ca8a04'
    ctx.beginPath(); ctx.arc(bx, by, r, 0, TAU); ctx.fill()
  }
  ctx.restore()

  drawBoneJaw(ctx, 234, -1, { width: 24, toothCount: 4, light: '#f5f5f4', mid: '#a8a29e', dark: '#44403c' })
  drawCrestPlaque(ctx, {
    y: 217, halfW: 32, halfH: 11.5, light: '#d9f99d', mid: '#4d7c0f', dark: '#14532d',
    inner: '#050806', wings: false, ph
  })
  // Duas lanternas de alma esmeralda flanqueando a placa
  drawEnergySpark(ctx, 74, 218, 7 + pulse * 2.5, '#4ade80', 0.95)
  drawEnergySpark(ctx, 166, 218, 7 + pulse * 2.5, '#4ade80', 0.95)
}

/** Roteador das 5 homenagens diretas dos prints de referência. */
export function drawPrintCrest(ctx, item, ph) {
  switch (item.motif) {
    case 'brasao_imperio_rubro': drawImperioRubro(ctx, ph); return true
    case 'brasao_vazio_crescente': drawVazioCrescente(ctx, ph); return true
    case 'brasao_lamina_cosmica': drawLaminaCosmica(ctx, ph); return true
    case 'brasao_kraken_abissal': drawKrakenAbissal(ctx, ph); return true
    case 'brasao_nevoa_arruinada': drawNevoaArruinada(ctx, ph); return true
    default: return false
  }
}
