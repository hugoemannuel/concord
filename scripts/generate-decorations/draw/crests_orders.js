import { CX, CY, TAU, hexToRgba } from './core.js'
import {
  drawSymmetric, drawAuraHalo, drawPaintedMist, drawBeveledRing,
  drawFacetedGem, drawCrestPlaque, drawSculptedWing, metalGrad, RING_R
} from './crest_core.js'
import {
  drawBoneJaw, drawCurlingTentacle, drawRibbedFeatherWing,
  drawVoluteScroll, drawEnergySpark
} from './crest_ornaments.js'
import { drawPrintCrest } from './crests_prints.js'
import { drawRankedElo } from './crests_elo.js'

const ORDER_SPECS = {
  brasao_forja_solar: {
    l: '#fef08a', m: '#ea580c', d: '#431407', glow: '#f97316', gem: '#facc15', style: 'sun', plaque: true
  },
  brasao_eclipse_lunar: {
    l: '#e2e8f0', m: '#4f46e5', d: '#1e1b4b', glow: '#818cf8', gem: '#c084fc', style: 'crescent', plaque: true
  },
  brasao_draconico_fogo: {
    l: '#fde047', m: '#b91c1c', d: '#450a0a', glow: '#f97316', gem: '#ef4444', style: 'dragon', plaque: true
  },
  brasao_serpente_abismo: {
    l: '#99f6e4', m: '#0f766e', d: '#042f2e', glow: '#14b8a6', gem: '#2dd4bf', style: 'tentacle', plaque: true
  },
  brasao_espectro_gelo: {
    l: '#e0f2fe', m: '#0284c7', d: '#082f49', glow: '#38bdf8', gem: '#7dd3fc', style: 'ice', plaque: true
  },
  brasao_hextech: {
    l: '#fef08a', m: '#b45309', d: '#451a03', glow: '#06b6d4', gem: '#22d3ee', style: 'hextech', plaque: true
  },
  brasao_quimtech: {
    l: '#d9f99d', m: '#4d7c0f', d: '#1a2e05', glow: '#84cc16', gem: '#a3e635', style: 'chemtech', plaque: true
  },
  brasao_celestial_estrela: {
    l: '#fef3c7', m: '#c084fc', d: '#312e81', glow: '#f472b6', gem: '#fde047', style: 'celestial', plaque: false
  },
  brasao_rosa_cristal: {
    l: '#fbcfe8', m: '#db2777', d: '#500724', glow: '#f472b6', gem: '#f9a8d4', style: 'crystal', plaque: true
  },
  brasao_vazio_escarlate: {
    l: '#fda4af', m: '#881337', d: '#1f051d', glow: '#e11d48', gem: '#fb7185', style: 'crescent', plaque: true
  },
  brasao_samurai_jade: {
    l: '#a7f3d0', m: '#047857', d: '#022c22', glow: '#34d399', gem: '#fbbf24', style: 'samurai', plaque: true
  },
  brasao_valquiria_luz: {
    l: '#fef9c3', m: '#eab308', d: '#422006', glow: '#fde047', gem: '#e0f2fe', style: 'valkyrie', plaque: true
  },
  brasao_corvo_sombrio: {
    l: '#cbd5e1', m: '#4c1d95', d: '#0f172a', glow: '#8b5cf6', gem: '#a78bfa', style: 'raven', plaque: true
  },
  brasao_tempestade_ouro: {
    l: '#fef08a', m: '#d97706', d: '#172554', glow: '#38bdf8', gem: '#facc15', style: 'storm', plaque: true
  },
  brasao_aco_runico: {
    l: '#cbd5e1', m: '#475569', d: '#0f172a', glow: null, gem: '#94a3b8', style: 'runic', plaque: true
  }
}

/** Ornamentos esculpidos em Bézier e nervuras metálicas por ordem/região (R=96.5). */
function drawOrderOrnaments(ctx, ph, spec) {
  const pulse = 0.5 + 0.5 * Math.sin(ph)
  switch (spec.style) {
    case 'sun':
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + Math.sin(ph) * 0.08
        ctx.save()
        ctx.translate(CX, CY)
        ctx.rotate(a)
        drawSculptedWing(ctx, [[-8, -100], [0, -126], [8, -100]], {
          light: spec.l, mid: spec.m, dark: spec.d, energy: spec.glow
        })
        ctx.restore()
      }
      break
    case 'crescent':
      drawSymmetric(ctx, (c) => {
        c.beginPath()
        c.moveTo(154, 8)
        c.bezierCurveTo(232, 28, 238, 114, 222, 172)
        c.lineTo(198, 172)
        c.bezierCurveTo(216, 138, 216, 68, 154, 8)
        c.closePath()
        c.fillStyle = metalGrad(c, 150, 8, 230, 172, spec.l, spec.m, spec.d)
        c.fill()
        c.lineWidth = 2
        c.strokeStyle = '#09090b'
        c.stroke()
        drawSculptedWing(c, [[186, 178], [222, 170, 214, 202], [182, 212]], {
          light: spec.l, mid: spec.m, dark: spec.d, energy: spec.glow
        })
      })
      break
    case 'dragon':
      drawSymmetric(ctx, (c) => {
        drawSculptedWing(c, [[180, 36], [236, 16], [228, 72], [198, 86]], {
          light: spec.l, mid: spec.m, dark: spec.d, energy: spec.glow
        })
        drawRibbedFeatherWing(c, -Math.PI * 0.16, Math.PI * 0.20, 96, 126, 4, {
          light: spec.l, mid: spec.m, dark: spec.d, energy: spec.glow, sweepDir: 1
        })
      })
      drawBoneJaw(ctx, 24, 1, { width: 28, toothCount: 5, light: '#fef3c7', mid: '#d6d3d1', dark: '#57534e' })
      break
    case 'tentacle':
      drawSymmetric(ctx, (c) => {
        drawCurlingTentacle(c, [
          [196, 184], [232, 142], [238, 68], [216, 38], [204, 52]
        ], { w0: 14, cLight: spec.l, cMid: spec.m, cDark: spec.d })
      })
      drawBoneJaw(ctx, 24, 1, { width: 26, toothCount: 4, light: spec.l, mid: spec.m, dark: spec.d })
      break
    case 'ice':
      drawSymmetric(ctx, (c) => {
        drawRibbedFeatherWing(c, -Math.PI * 0.36, Math.PI * 0.14, 96, 128, 6, {
          light: '#ffffff', mid: spec.m, dark: spec.d, energy: spec.glow, sweepDir: -1
        })
        drawSculptedWing(c, [[202, 160], [236, 182], [210, 212], [186, 190]], {
          light: '#ffffff', mid: spec.m, dark: spec.d
        })
      })
      break
    case 'hextech':
      drawSymmetric(ctx, (c) => {
        drawSculptedWing(c, [[198, 54], [234, 46, 238, 92], [212, 102]], {
          light: spec.l, mid: spec.m, dark: spec.d, energy: spec.glow
        })
        drawSculptedWing(c, [[210, 136], [238, 146, 228, 192], [194, 184]], {
          light: spec.l, mid: spec.m, dark: spec.d, energy: spec.glow
        })
        drawVoluteScroll(c, 216, 118, 7.5, -1, { light: spec.l, mid: spec.m, dark: spec.d })
        drawFacetedGem(c, 226, 118, 7, 10, {
          light: '#ffffff', mid: spec.gem, dark: spec.d, glow: spec.glow, shape: 'hex', ph
        })
      })
      break
    case 'chemtech':
      drawSymmetric(ctx, (c) => {
        drawSculptedWing(c, [[198, 58], [236, 44, 238, 102], [210, 114]], {
          light: spec.l, mid: spec.m, dark: spec.d, energy: spec.glow
        })
        drawFacetedGem(c, 222, 144, 7.5, 10.5, {
          light: '#ecfccb', mid: spec.gem, dark: spec.d, glow: spec.glow, shape: 'hex', ph
        })
      })
      break
    case 'celestial':
      drawSymmetric(ctx, (c) => {
        drawRibbedFeatherWing(c, -Math.PI * 0.36, Math.PI * 0.22, 96, 128, 6, {
          light: spec.l, mid: spec.m, dark: spec.d, energy: spec.glow, sweepDir: -1
        })
      })
      drawFacetedGem(ctx, CX, 218, 10.5, 12.5, {
        light: '#ffffff', mid: spec.gem, dark: spec.d, glow: spec.glow, shape: 'diamond', ph
      })
      break
    case 'crystal':
      drawSymmetric(ctx, (c) => {
        drawFacetedGem(c, 218, 72, 9, 16, {
          light: '#ffffff', mid: spec.gem, dark: spec.d, glow: spec.glow, shape: 'kite', ph
        })
        drawFacetedGem(c, 224, 134, 8, 14, {
          light: '#ffffff', mid: spec.m, dark: spec.d, glow: spec.glow, shape: 'diamond', ph
        })
      })
      break
    case 'samurai':
      drawSymmetric(ctx, (c) => {
        drawSculptedWing(c, [[130, 24], [188, 6], [174, 28], [138, 32]], {
          light: '#fef08a', mid: '#d97706', dark: '#451a03', energy: spec.glow
        })
        drawSculptedWing(c, [[208, 80], [238, 92], [234, 142], [206, 142]], {
          light: spec.l, mid: spec.m, dark: spec.d
        })
      })
      break
    case 'valkyrie':
    case 'raven':
      drawSymmetric(ctx, (c) => {
        drawRibbedFeatherWing(c, -Math.PI * 0.38, Math.PI * 0.16, 96, 128, 6, {
          light: spec.l, mid: spec.m, dark: spec.d, energy: spec.glow, sweepDir: -1
        })
        drawVoluteScroll(c, 212, 126, 7.5, -1, { light: spec.l, mid: spec.m, dark: spec.d })
      })
      break
    case 'storm':
      drawSymmetric(ctx, (c) => {
        drawRibbedFeatherWing(c, -Math.PI * 0.36, 0.0, 96, 126, 5, {
          light: spec.l, mid: spec.m, dark: spec.d, energy: spec.glow, sweepDir: -1
        })
        c.strokeStyle = hexToRgba(spec.glow, 0.78 + pulse * 0.22)
        c.lineWidth = 2.6
        c.beginPath()
        c.moveTo(214, 116); c.lineTo(234, 132); c.lineTo(220, 148); c.lineTo(232, 172)
        c.stroke()
      })
      break
    case 'runic':
    default:
      drawSymmetric(ctx, (c) => {
        drawSculptedWing(c, [[206, 80], [235, 70, 236, 118], [208, 122]], {
          light: spec.l, mid: spec.m, dark: spec.d
        })
        drawSculptedWing(c, [[206, 134], [234, 150, 218, 186], [194, 168]], {
          light: spec.l, mid: spec.m, dark: spec.d
        })
      })
      break
  }
}

/** Despachante geral da categoria Brasões & Elos (elos_brasoes). */
export function drawElosBrasoes(ctx, item, phase) {
  const ph = item.animated ? phase : 0.7
  if (drawPrintCrest(ctx, item, ph)) return
  if (drawRankedElo(ctx, item, ph)) return

  const spec = ORDER_SPECS[item.motif]
  if (!spec) return

  const pulse = 0.5 + 0.5 * Math.sin(ph)
  if (spec.glow) {
    drawAuraHalo(ctx, { color: spec.glow, innerR: 84, outerR: 124, alpha: 0.44 + pulse * 0.14 })
    if (item.animated) {
      drawPaintedMist(ctx, ph, {
        primary: spec.glow, secondary: spec.gem, count: 6, baseR: 97, spread: 16, alpha: 0.48
      })
    }
  }

  drawOrderOrnaments(ctx, ph, spec)

  drawBeveledRing(ctx, {
    r: RING_R, width: 10, light: spec.l, mid: spec.m, dark: spec.d,
    notches: 8, rivets: spec.style === 'hextech' || spec.style === 'runic' ? 8 : 4,
    glowColor: spec.glow, glowAlpha: 0.4
  })

  drawFacetedGem(ctx, CX, 18, 8, 12, {
    light: '#ffffff', mid: spec.gem, dark: spec.d, glow: spec.glow, shape: 'kite', ph
  })

  if (spec.plaque) {
    drawCrestPlaque(ctx, {
      y: 217, halfW: 32, halfH: 11.5, light: spec.l, mid: spec.m, dark: spec.d,
      gemMid: spec.gem, gemLight: '#ffffff', ph
    })
  }

  if (spec.glow && item.animated) {
    for (let i = 0; i < 4; i++) {
      const a = ph + (i * Math.PI) / 2
      drawEnergySpark(ctx, CX + Math.cos(a) * 102, CY + Math.sin(a) * 102, 5 + pulse * 2.5, spec.glow, 0.8)
    }
  }
}
