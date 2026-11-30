import { CX, CY, TAU, hexToRgba } from './core.js'
import {
  drawSymmetric, drawAuraHalo, drawPaintedMist, drawBeveledRing,
  drawFacetedGem, drawCrestPlaque, drawSculptedWing, metalGrad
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

/** Ornamentos esculpidos em Bézier e nervuras metálicas por ordem/região. */
function drawOrderOrnaments(ctx, ph, spec) {
  const pulse = 0.5 + 0.5 * Math.sin(ph)
  switch (spec.style) {
    case 'sun':
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + Math.sin(ph) * 0.08
        ctx.save()
        ctx.translate(CX, CY)
        ctx.rotate(a)
        drawSculptedWing(ctx, [[-8, -82], [0, -108], [8, -82]], {
          light: spec.l, mid: spec.m, dark: spec.d, energy: spec.glow
        })
        ctx.restore()
      }
      break
    case 'crescent':
      drawSymmetric(ctx, (c) => {
        c.beginPath()
        c.moveTo(156, 22)
        c.bezierCurveTo(226, 48, 232, 114, 212, 158)
        c.lineTo(186, 158)
        c.bezierCurveTo(202, 128, 200, 74, 156, 22)
        c.closePath()
        c.fillStyle = metalGrad(c, 154, 22, 226, 158, spec.l, spec.m, spec.d)
        c.fill()
        c.lineWidth = 2
        c.strokeStyle = '#09090b'
        c.stroke()
        drawSculptedWing(c, [[168, 166], [208, 156, 198, 188], [166, 198]], {
          light: spec.l, mid: spec.m, dark: spec.d, energy: spec.glow
        })
      })
      break
    case 'dragon':
      drawSymmetric(ctx, (c) => {
        drawSculptedWing(c, [[160, 42], [228, 22], [218, 78], [186, 90]], {
          light: spec.l, mid: spec.m, dark: spec.d, energy: spec.glow
        })
        drawRibbedFeatherWing(c, -Math.PI * 0.14, Math.PI * 0.22, 76, 112, 4, {
          light: spec.l, mid: spec.m, dark: spec.d, energy: spec.glow, sweepDir: 1
        })
      })
      drawBoneJaw(ctx, 40, 1, { width: 24, toothCount: 4, light: '#fef3c7', mid: '#d6d3d1', dark: '#57534e' })
      break
    case 'tentacle':
      drawSymmetric(ctx, (c) => {
        drawCurlingTentacle(c, [
          [176, 164], [216, 124], [224, 54], [202, 28], [190, 42]
        ], { w0: 14, cLight: spec.l, cMid: spec.m, cDark: spec.d })
      })
      drawBoneJaw(ctx, 42, 1, { width: 22, toothCount: 4, light: spec.l, mid: spec.m, dark: spec.d })
      break
    case 'ice':
      drawSymmetric(ctx, (c) => {
        drawRibbedFeatherWing(c, -Math.PI * 0.34, Math.PI * 0.14, 76, 114, 6, {
          light: '#ffffff', mid: spec.m, dark: spec.d, energy: spec.glow, sweepDir: -1
        })
        drawSculptedWing(c, [[182, 148], [218, 168], [190, 196], [168, 174]], {
          light: '#ffffff', mid: spec.m, dark: spec.d
        })
      })
      break
    case 'hextech':
      drawSymmetric(ctx, (c) => {
        drawSculptedWing(c, [[178, 62], [216, 52, 224, 96], [194, 106]], {
          light: spec.l, mid: spec.m, dark: spec.d, energy: spec.glow
        })
        drawSculptedWing(c, [[192, 124], [222, 134, 212, 174], [176, 168]], {
          light: spec.l, mid: spec.m, dark: spec.d, energy: spec.glow
        })
        drawVoluteScroll(c, 194, 114, 7, -1, { light: spec.l, mid: spec.m, dark: spec.d })
        drawFacetedGem(c, 206, 114, 7.5, 10.5, {
          light: '#ffffff', mid: spec.gem, dark: spec.d, glow: spec.glow, shape: 'hex', ph
        })
      })
      break
    case 'chemtech':
      drawSymmetric(ctx, (c) => {
        drawSculptedWing(c, [[178, 66], [220, 48, 222, 108], [192, 118]], {
          light: spec.l, mid: spec.m, dark: spec.d, energy: spec.glow
        })
        drawFacetedGem(c, 202, 142, 7.5, 10.5, {
          light: '#ecfccb', mid: spec.gem, dark: spec.d, glow: spec.glow, shape: 'hex', ph
        })
      })
      break
    case 'celestial':
      drawSymmetric(ctx, (c) => {
        drawRibbedFeatherWing(c, -Math.PI * 0.34, Math.PI * 0.24, 76, 113, 6, {
          light: spec.l, mid: spec.m, dark: spec.d, energy: spec.glow, sweepDir: -1
        })
      })
      drawFacetedGem(ctx, CX, 200, 10.5, 12.5, {
        light: '#ffffff', mid: spec.gem, dark: spec.d, glow: spec.glow, shape: 'diamond', ph
      })
      break
    case 'crystal':
      drawSymmetric(ctx, (c) => {
        drawFacetedGem(c, 198, 78, 9.5, 17, {
          light: '#ffffff', mid: spec.gem, dark: spec.d, glow: spec.glow, shape: 'kite', ph
        })
        drawFacetedGem(c, 204, 132, 8.5, 14.5, {
          light: '#ffffff', mid: spec.m, dark: spec.d, glow: spec.glow, shape: 'diamond', ph
        })
      })
      break
    case 'samurai':
      drawSymmetric(ctx, (c) => {
        drawSculptedWing(c, [[130, 38], [186, 16], [172, 42], [138, 46]], {
          light: '#fef08a', mid: '#d97706', dark: '#451a03', energy: spec.glow
        })
        drawSculptedWing(c, [[190, 84], [220, 96], [216, 142], [188, 142]], {
          light: spec.l, mid: spec.m, dark: spec.d
        })
      })
      break
    case 'valkyrie':
    case 'raven':
      drawSymmetric(ctx, (c) => {
        drawRibbedFeatherWing(c, -Math.PI * 0.36, Math.PI * 0.16, 76, 115, 6, {
          light: spec.l, mid: spec.m, dark: spec.d, energy: spec.glow, sweepDir: -1
        })
        drawVoluteScroll(c, 184, 122, 7.5, -1, { light: spec.l, mid: spec.m, dark: spec.d })
      })
      break
    case 'storm':
      drawSymmetric(ctx, (c) => {
        drawRibbedFeatherWing(c, -Math.PI * 0.34, 0.0, 76, 114, 5, {
          light: spec.l, mid: spec.m, dark: spec.d, energy: spec.glow, sweepDir: -1
        })
        c.strokeStyle = hexToRgba(spec.glow, 0.78 + pulse * 0.22)
        c.lineWidth = 2.6
        c.beginPath()
        c.moveTo(196, 114); c.lineTo(216, 130); c.lineTo(202, 144); c.lineTo(214, 168)
        c.stroke()
      })
      break
    case 'runic':
    default:
      drawSymmetric(ctx, (c) => {
        drawSculptedWing(c, [[188, 82], [216, 72, 218, 116], [190, 120]], {
          light: spec.l, mid: spec.m, dark: spec.d
        })
        drawSculptedWing(c, [[188, 128], [214, 144, 200, 174], [178, 158]], {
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
    drawAuraHalo(ctx, { color: spec.glow, innerR: 64, outerR: 114, alpha: 0.44 + pulse * 0.14 })
    if (item.animated) {
      drawPaintedMist(ctx, ph, {
        primary: spec.glow, secondary: spec.gem, count: 6, baseR: 90, spread: 16, alpha: 0.48
      })
    }
  }

  drawOrderOrnaments(ctx, ph, spec)

  drawBeveledRing(ctx, {
    r: 76, width: 10, light: spec.l, mid: spec.m, dark: spec.d,
    notches: 8, rivets: spec.style === 'hextech' || spec.style === 'runic' ? 8 : 4,
    glowColor: spec.glow, glowAlpha: 0.4
  })

  drawFacetedGem(ctx, CX, 31, 8.5, 12.5, {
    light: '#ffffff', mid: spec.gem, dark: spec.d, glow: spec.glow, shape: 'kite', ph
  })

  if (spec.plaque) {
    drawCrestPlaque(ctx, {
      y: 198, halfW: 29, halfH: 11.5, light: spec.l, mid: spec.m, dark: spec.d,
      gemMid: spec.gem, gemLight: '#ffffff', ph
    })
  }

  if (spec.glow && item.animated) {
    for (let i = 0; i < 4; i++) {
      const a = ph + (i * Math.PI) / 2
      drawEnergySpark(ctx, CX + Math.cos(a) * 96, CY + Math.sin(a) * 96, 5 + pulse * 2.5, spec.glow, 0.8)
    }
  }
}
