import { CX, CY, TAU, hexToRgba } from './core.js'
import {
  drawSymmetric, drawAuraHalo, drawPaintedMist, drawBeveledRing,
  drawFacetedGem, drawCrestPlaque, drawSculptedWing, metalGrad
} from './crest_core.js'
import {
  drawBoneJaw, drawCurlingTentacle, drawVoluteScroll,
  drawRibbedFeatherWing, drawCannon, drawSilkTassel, drawEnergySpark
} from './crest_ornaments.js'

/** Print #0: Império Rubro (asas carmesim/ouro, volutas, glifos rubros e borlas de seda). */
function drawImperioRubro(ctx, ph) {
  const pulse = 0.5 + 0.5 * Math.sin(ph)
  drawAuraHalo(ctx, { color: '#e11d48', innerR: 64, outerR: 118, alpha: 0.58 })
  drawPaintedMist(ctx, ph, { primary: '#dc2626', secondary: '#fb7185', count: 8, baseR: 92, spread: 19, alpha: 0.56 })

  // Arco dourado gravado e medalhão traseiro no topo + glifos rubros flutuantes nas laterais
  ctx.save()
  const topG = ctx.createRadialGradient(CX, 38, 4, CX, 38, 34)
  topG.addColorStop(0, '#fde047')
  topG.addColorStop(0.45, '#ef4444')
  topG.addColorStop(1, 'rgba(127,29,29,0)')
  ctx.fillStyle = topG
  ctx.beginPath()
  ctx.arc(CX, 46, 34, Math.PI, TAU)
  ctx.fill()
  ctx.restore()

  drawSymmetric(ctx, (c) => {
    // Glifo vertical rúnico brilhante na névoa externa
    c.save()
    c.globalCompositeOperation = 'lighter'
    c.strokeStyle = hexToRgba('#fb7185', 0.72 + pulse * 0.25)
    c.lineWidth = 2.4
    c.beginPath()
    c.moveTo(222, 100); c.lineTo(222, 120)
    c.moveTo(217, 106); c.lineTo(227, 106)
    c.moveTo(218, 113); c.lineTo(226, 116)
    c.stroke()
    c.restore()

    // Pontas douradas da coroa superior + asas carmesim curvadas com garras douradas
    drawSculptedWing(c, [[132, 38], [148, 20], [156, 38], [142, 48]], {
      light: '#fef08a', mid: '#d97706', dark: '#451a03'
    })
    drawSculptedWing(c, [[162, 54], [202, 42, 224, 46], [218, 72, 198, 88], [176, 86]], {
      light: '#fef08a', mid: '#dc2626', dark: '#450a0a', energy: '#f43f5e'
    })
    drawSculptedWing(c, [[204, 48], [224, 38], [216, 62], [196, 60]], {
      light: '#fef9c3', mid: '#d97706', dark: '#451a03'
    })
    // Ombreiras laterais chanfradas + volutas barrocas no meio
    drawSculptedWing(c, [[192, 108], [210, 134], [196, 166], [176, 152]], {
      light: '#fde68a', mid: '#92400e', dark: '#291005'
    })
    drawVoluteScroll(c, 192, 98, 9, -1, { light: '#fef08a', mid: '#b45309', dark: '#451a03' })
    // Presas/chifres inferiores e borlas de seda carmesim
    drawSilkTassel(c, 156, 206, 24, Math.sin(ph) * 2.2, { color: '#dc2626', dark: '#7f1d1d', gold: '#facc15' })
    drawSculptedWing(c, [[156, 194], [178, 166], [172, 196], [154, 204]], {
      light: '#fef08a', mid: '#b45309', dark: '#451a03'
    })
  })
  drawVoluteScroll(ctx, 140, 48, 8, -1, { light: '#fef08a', mid: '#d97706', dark: '#451a03' })
  drawVoluteScroll(ctx, 100, 48, 8, 1, { light: '#fef08a', mid: '#d97706', dark: '#451a03' })

  drawBeveledRing(ctx, {
    r: 76, width: 11, light: '#fde68a', mid: '#b45309', dark: '#451a03',
    glowColor: '#ef4444', glowAlpha: 0.45
  })
  drawCrestPlaque(ctx, {
    y: 198, halfW: 28, halfH: 11, light: '#fde68a', mid: '#b45309', dark: '#451a03',
    inner: '#060609', wings: false, ph
  })
  drawEnergySpark(ctx, CX, 31, 6 + pulse * 2.5, '#fbbf24', 0.85)
}

/** Print #1: Vazio Crescente (grandes crescentes champagne-ouro + orbes violetas e base flor-de-lis). */
function drawVazioCrescente(ctx, ph) {
  const pulse = 0.5 + 0.5 * Math.sin(ph)
  drawAuraHalo(ctx, { color: '#a855f7', innerR: 62, outerR: 114, alpha: 0.52 })

  drawSymmetric(ctx, (c) => {
    // Leque inferior de energia roxa
    c.fillStyle = hexToRgba('#7e22ce', 0.42)
    c.beginPath()
    c.moveTo(CX, 184)
    c.quadraticCurveTo(174, 212, 174, 164)
    c.lineTo(CX, 162)
    c.closePath()
    c.fill()

    // Cavidade luminosa com orbe plasma magenta-violeta dentro do crescente
    const og = c.createRadialGradient(198, 122, 3, 198, 122, 30)
    og.addColorStop(0, '#fae8ff')
    og.addColorStop(0.28, '#d946ef')
    og.addColorStop(0.68, '#7e22ce')
    og.addColorStop(1, 'rgba(46,16,101,0)')
    c.fillStyle = og
    c.beginPath()
    c.arc(198, 122, 30, 0, TAU)
    c.fill()

    // Lâmina gigante em lua crescente champagne-bronze com nervuras gravadas
    c.beginPath()
    c.moveTo(160, 18)
    c.bezierCurveTo(228, 42, 236, 114, 218, 162)
    c.lineTo(186, 162)
    c.bezierCurveTo(202, 134, 206, 72, 160, 18)
    c.closePath()
    c.fillStyle = metalGrad(c, 158, 18, 228, 162, '#fef3c7', '#9a7144', '#2e1065')
    c.fill()
    c.lineWidth = 2
    c.strokeStyle = '#09090b'
    c.stroke()

    // Sulcos de pena na ponta superior do crescente
    c.strokeStyle = hexToRgba('#fef3c7', 0.65)
    c.lineWidth = 1.2
    c.beginPath()
    c.moveTo(176, 36); c.quadraticCurveTo(196, 54, 204, 72)
    c.moveTo(186, 48); c.quadraticCurveTo(206, 68, 210, 88)
    c.stroke()

    // Base alada violeta + garra dourada segurando o plasma
    drawSculptedWing(c, [[156, 184], [186, 164], [176, 206], [136, 212]], {
      light: '#f5d0fe', mid: '#7e22ce', dark: '#2e1065', energy: '#d946ef'
    })
  })

  drawBeveledRing(ctx, {
    r: 71, width: 6.8, light: '#fef3c7', mid: '#b48a5a', dark: '#3b0764',
    glowColor: '#d946ef', glowAlpha: 0.45
  })
  // Flor-de-lis rose-bronze inferior + estrela diamante rosa-rubi
  drawSymmetric(ctx, (c) => {
    drawSculptedWing(c, [[CX, 198], [136, 198], [132, 216], [CX, 222]], {
      light: '#fde68a', mid: '#a16207', dark: '#3b0764'
    })
  })
  drawFacetedGem(ctx, CX, 206, 7.5, 11, {
    light: '#fae8ff', mid: '#ec4899', dark: '#4c0519', glow: '#f472b6', shape: 'diamond', ph
  })
  drawEnergySpark(ctx, 42, 122, 7 + pulse * 3, '#f0abfc', 0.92)
  drawEnergySpark(ctx, 198, 122, 7 + pulse * 3, '#f0abfc', 0.92)
}

/** Print #2: Lâmina Cósmica (asa assimétrica com nervuras metálicas, névoa violeta e placa aço). */
function drawLaminaCosmica(ctx, ph) {
  const pulse = 0.5 + 0.5 * Math.sin(ph)
  drawAuraHalo(ctx, { color: '#7c3aed', innerR: 62, outerR: 116, alpha: 0.56 })
  drawPaintedMist(ctx, ph, { primary: '#9333ea', secondary: '#38bdf8', count: 8, baseR: 92, spread: 19, alpha: 0.62 })

  // Grande asa superior assimétrica com nervuras de aço varrendo do flanco esquerdo até a ponta superior direita
  drawRibbedFeatherWing(ctx, -Math.PI * 0.94, -Math.PI * 0.30, 76, 114, 7, {
    light: '#f1f5f9', mid: '#6366f1', dark: '#1e1b4b', energy: '#e879f9', sweepDir: 1
  })
  drawSculptedWing(ctx, [[34, 96], [62, 28, 126, 24], [156, 22, 166, 28], [122, 40, 56, 86]], {
    light: '#f8fafc', mid: '#94a3b8', dark: '#1e1b4b', energy: '#a855f7'
  })

  // Asas inferiores metálicas com brilho magenta
  drawRibbedFeatherWing(ctx, Math.PI * 0.96, Math.PI * 0.60, 76, 110, 5, {
    light: '#e2e8f0', mid: '#475569', dark: '#1e1b4b', energy: '#c084fc', sweepDir: -1
  })
  drawRibbedFeatherWing(ctx, Math.PI * 0.04, Math.PI * 0.40, 76, 110, 5, {
    light: '#e2e8f0', mid: '#475569', dark: '#1e1b4b', energy: '#c084fc', sweepDir: 1
  })

  drawBeveledRing(ctx, {
    r: 76, width: 10.5, light: '#f1f5f9', mid: '#64748b', dark: '#1e1b4b',
    glowColor: '#8b5cf6', glowAlpha: 0.45
  })

  // Cluster cristalino inferior atrás da placa de aço
  drawFacetedGem(ctx, CX, 224, 9, 13, {
    light: '#e0f2fe', mid: '#7c3aed', dark: '#1e1b4b', glow: '#38bdf8', shape: 'kite', ph
  })
  drawCrestPlaque(ctx, {
    y: 198, halfW: 29, halfH: 11.5, light: '#e2e8f0', mid: '#64748b', dark: '#1e293b',
    inner: '#050508', wings: false, ph
  })
  drawEnergySpark(ctx, 136, 30, 6 + pulse * 3, '#f0abfc', 0.9)
}

/** Print #3: Kraken Abissal (tentáculos em S enrolados, sabres, presas e canhões bilgewater). */
function drawKrakenAbissal(ctx, ph) {
  const w = Math.sin(ph) * 2.5
  drawAuraHalo(ctx, { color: '#10b981', innerR: 60, outerR: 116, alpha: 0.52 })

  drawSymmetric(ctx, (c) => {
    // Tentáculo principal longo em S terminando em espiral no topo externo
    drawCurlingTentacle(c, [
      [172, 168], [214, 122], [224, 52 + w], [202, 26 + w], [186, 36 + w], [196, 48 + w]
    ], { w0: 15, cLight: '#6ee7b7', cMid: '#10b981', cDark: '#064e3b' })
    // Tentáculo médio curvado para fora
    drawCurlingTentacle(c, [
      [182, 146], [218, 122], [230, 88 - w], [214, 72 - w], [206, 84 - w]
    ], { w0: 11, cLight: '#a7f3d0', cMid: '#059669', cDark: '#022c22' })
    // Tentáculo inferior abraçando a base
    drawCurlingTentacle(c, [
      [148, 200], [184, 192], [206, 174], [196, 158]
    ], { w0: 10, cLight: '#6ee7b7', cMid: '#047857', cDark: '#022c22' })

    // Sabre/arpão metálico cruzando a lateral inferior
    drawSculptedWing(c, [[146, 186], [208, 118], [198, 162], [156, 196]], {
      light: '#e2e8f0', mid: '#475569', dark: '#0f172a', energy: '#34d399'
    })
  })

  drawBeveledRing(ctx, {
    r: 72, width: 9, light: '#e7e5e4', mid: '#78716c', dark: '#1c1917',
    glowColor: '#10b981', glowAlpha: 0.48
  })

  // Mandíbula óssea no topo + ponta de lança dourada
  drawBoneJaw(ctx, 43, 1, { width: 23, toothCount: 4, light: '#fef3c7', mid: '#d6d3d1', dark: '#57534e' })
  drawFacetedGem(ctx, CX, 28, 7.5, 11, {
    light: '#fef08a', mid: '#ca8a04', dark: '#451a03', glow: '#34d399', shape: 'kite', ph
  })

  // Brilho verde abissal central, mandíbula inferior e canhões 3D
  drawEnergySpark(ctx, CX, 196, 18, '#34d399', 0.85)
  drawBoneJaw(ctx, 214, -1, { width: 21, toothCount: 4, light: '#fef3c7', mid: '#d6d3d1', dark: '#44403c' })
  drawCannon(ctx, 82, 198, -0.45, { light: '#cbd5e1', mid: '#57534e', dark: '#1c1917', glow: '#34d399' })
  drawCannon(ctx, 158, 198, 0.45, { light: '#cbd5e1', mid: '#57534e', dark: '#1c1917', glow: '#34d399' })
}

/** Print #4: Névoa Arruinada (mandíbula óssea completa, postes góticos, lanternas, correntes e névoa verde). */
function drawNevoaArruinada(ctx, ph) {
  const pulse = 0.5 + 0.5 * Math.sin(ph)
  drawAuraHalo(ctx, { color: '#22c55e', innerR: 62, outerR: 118, alpha: 0.58 })
  drawPaintedMist(ctx, ph, { primary: '#22c55e', secondary: '#4ade80', count: 8, baseR: 92, spread: 20, alpha: 0.62 })

  // Ponta enrolada da névoa na direita superior e esquerda média
  drawCurlingTentacle(ctx, [[192, 92], [216, 48], [202, 22], [188, 28]], {
    w0: 12, cLight: '#86efac', cMid: '#16a34a', cDark: '#052e16'
  })
  drawCurlingTentacle(ctx, [[42, 134], [20, 114], [22, 90], [34, 96]], {
    w0: 10, cLight: '#86efac', cMid: '#16a34a', cDark: '#052e16'
  })

  drawSymmetric(ctx, (c) => {
    // Poste/arpão lateral alto + pilastra de armadura oliva-bronze
    drawSculptedWing(c, [[182, 58], [192, 38], [198, 66], [190, 84]], {
      light: '#bef264', mid: '#4d7c0f', dark: '#14532d'
    })
    drawSculptedWing(c, [[190, 62], [208, 72, 212, 134], [206, 174, 194, 188], [178, 178]], {
      light: '#bef264', mid: '#3f6212', dark: '#14532d', energy: '#22c55e'
    })
    drawVoluteScroll(c, 162, 42, 9, -1, { light: '#bef264', mid: '#4d7c0f', dark: '#14532d' })
    // Adaga metálica conectada ao flanco nos cantos inferiores
    drawSculptedWing(c, [[154, 194], [216, 198], [206, 206], [152, 202]], {
      light: '#e2e8f0', mid: '#475569', dark: '#0f172a'
    })
  })

  drawBeveledRing(ctx, {
    r: 73, width: 10, light: '#d9f99d', mid: '#65a30d', dark: '#14532d',
    glowColor: '#22c55e', glowAlpha: 0.48
  })

  // Crânio/mandíbula óssea no topo + coroa apontada
  drawBoneJaw(ctx, 37, 1, { width: 28, toothCount: 5, light: '#f5f5f4', mid: '#d6d3d1', dark: '#57534e' })
  drawFacetedGem(ctx, CX, 20, 9, 6.5, {
    light: '#ecfccb', mid: '#65a30d', dark: '#14532d', glow: '#4ade80', shape: 'hex', ph
  })

  // Corrente pendente esquerda e berloques direita na base
  ctx.save()
  ctx.strokeStyle = '#78716c'
  ctx.lineWidth = 2
  ctx.setLineDash([3, 2])
  ctx.beginPath()
  ctx.moveTo(74, 208); ctx.quadraticCurveTo(84, 228, 102, 224)
  ctx.stroke()
  ctx.setLineDash([])
  for (const [bx, by, r] of [[158, 212, 2.2], [162, 220, 2.8], [160, 227, 2.0]]) {
    ctx.fillStyle = '#ca8a04'
    ctx.beginPath(); ctx.arc(bx, by, r, 0, TAU); ctx.fill()
  }
  ctx.restore()

  drawBoneJaw(ctx, 222, -1, { width: 22, toothCount: 4, light: '#f5f5f4', mid: '#a8a29e', dark: '#44403c' })
  drawCrestPlaque(ctx, {
    y: 196, halfW: 28, halfH: 11, light: '#d9f99d', mid: '#4d7c0f', dark: '#14532d',
    inner: '#050806', wings: false, ph
  })
  // Duas lanternas de alma esmeralda flanqueando a placa
  drawEnergySpark(ctx, 82, 200, 7 + pulse * 2.5, '#4ade80', 0.95)
  drawEnergySpark(ctx, 158, 200, 7 + pulse * 2.5, '#4ade80', 0.95)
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
