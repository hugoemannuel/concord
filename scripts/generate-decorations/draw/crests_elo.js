import { CX, CY, hexToRgba } from './core.js'
import {
  drawSymmetric, drawAuraHalo, drawPaintedMist, drawBeveledRing,
  drawFacetedGem, drawCrestPlaque, drawSculptedWing
} from './crest_core.js'
import { drawRibbedFeatherWing, drawVoluteScroll, drawEnergySpark } from './crest_ornaments.js'

const ELO_CONFIGS = {
  elo_ferro: { l: '#a1a1aa', m: '#52525b', d: '#18181b', glow: null, gem: '#71717a', tier: 1 },
  elo_bronze: { l: '#fdba74', m: '#9a3412', d: '#29150a', glow: null, gem: '#c2410c', tier: 2 },
  elo_prata: { l: '#f1f5f9', m: '#94a3b8', d: '#334155', glow: null, gem: '#bae6fd', tier: 3 },
  elo_ouro: { l: '#fef08a', m: '#ca8a04', d: '#451a03', glow: '#facc15', gem: '#fbbf24', tier: 4 },
  elo_platina: { l: '#a5f3fc', m: '#0d9488', d: '#042f2e', glow: '#2dd4bf', gem: '#5eead4', tier: 5 },
  elo_esmeralda: { l: '#bbf7d0', m: '#16a34a', d: '#052e16', glow: '#4ade80', gem: '#22c55e', tier: 6 },
  elo_diamante: { l: '#e0f2fe', m: '#2563eb', d: '#172554', glow: '#60a5fa', gem: '#38bdf8', tier: 7 },
  elo_mestre: { l: '#f5d0fe', m: '#9333ea', d: '#2e1065', glow: '#c084fc', gem: '#e879f9', tier: 8 },
  elo_grao_mestre: { l: '#fecaca', m: '#b91c1c', d: '#450a0a', glow: '#f87171', gem: '#ef4444', tier: 9 },
  elo_desafiante: { l: '#fef9c3', m: '#d97706', d: '#451a03', glow: '#38bdf8', gem: '#22d3ee', tier: 10 }
}

/** Desenha os 10 brasões ranqueados estilo LoL (Ferro a Desafiante) com curvatura esculpida. */
export function drawRankedElo(ctx, item, ph) {
  const cfg = ELO_CONFIGS[item.motif]
  if (!cfg) return false

  const pulse = 0.5 + 0.5 * Math.sin(ph)
  if (cfg.glow) {
    drawAuraHalo(ctx, { color: cfg.glow, innerR: 64, outerR: 114, alpha: 0.36 + pulse * 0.18 })
  }
  if (cfg.tier >= 7) {
    drawPaintedMist(ctx, ph, {
      primary: cfg.glow,
      secondary: cfg.tier === 10 ? '#fde047' : cfg.gem,
      count: 7,
      baseR: 90,
      spread: 17,
      alpha: 0.48
    })
  }

  // Ombreiras e asas laterais esculpidas conforme o tier ranqueado
  drawSymmetric(ctx, (c) => {
    if (cfg.tier <= 3) {
      drawSculptedWing(c, [[192, 92], [216, 82], [214, 122], [204, 146], [188, 148]], {
        light: cfg.l, mid: cfg.m, dark: cfg.d
      })
    } else if (cfg.tier <= 6) {
      drawSculptedWing(c, [[186, 78], [228, 48], [220, 96], [194, 114]], {
        light: cfg.l, mid: cfg.m, dark: cfg.d, energy: cfg.glow
      })
      drawSculptedWing(c, [[194, 116], [222, 126], [204, 168], [182, 156]], {
        light: cfg.l, mid: cfg.m, dark: cfg.d
      })
      drawVoluteScroll(c, 166, 54, 7.5, -1, { light: cfg.l, mid: cfg.m, dark: cfg.d })
    } else {
      // Diamante+: asas curvadas com nervuras metálicas radiais + volutas reais
      drawRibbedFeatherWing(c, -Math.PI * 0.34, Math.PI * 0.14, 76, 115, 6, {
        light: cfg.l, mid: cfg.m, dark: cfg.d, energy: cfg.glow, sweepDir: -1
      })
      drawSculptedWing(c, [[190, 134], [216, 154], [200, 178], [176, 156]], {
        light: cfg.l, mid: cfg.m, dark: cfg.d
      })
      drawVoluteScroll(c, 184, 108, 7.5, -1, { light: cfg.l, mid: cfg.m, dark: cfg.d })
    }
  })

  // Coroa superior
  if (cfg.tier >= 4) {
    drawSymmetric(ctx, (c) => {
      drawSculptedWing(c, [[124, 38], [142, 14], [150, 34], [132, 46]], {
        light: cfg.l, mid: cfg.m, dark: cfg.d, energy: cfg.glow
      })
    })
  }
  if (cfg.tier === 10) {
    // Laurel celeste e asas supremas no topo de Desafiante
    drawSymmetric(ctx, (c) => {
      drawSculptedWing(c, [[144, 36], [184, 16], [174, 42], [154, 48]], {
        light: '#fef9c3', mid: '#06b6d4', dark: '#083344', energy: '#22d3ee'
      })
    })
  }

  drawBeveledRing(ctx, {
    r: 76,
    width: cfg.tier >= 8 ? 10.5 : 9.5,
    light: cfg.l,
    mid: cfg.m,
    dark: cfg.d,
    notches: cfg.tier <= 3 ? 6 : 8,
    rivets: cfg.tier >= 5 ? 8 : 4,
    glowColor: cfg.glow,
    glowAlpha: 0.38
  })

  drawFacetedGem(ctx, CX, 31, cfg.tier >= 6 ? 8.5 : 6.5, cfg.tier >= 6 ? 13 : 9.5, {
    light: '#ffffff', mid: cfg.gem, dark: cfg.d, glow: cfg.glow,
    shape: cfg.tier >= 6 ? 'kite' : 'diamond', ph
  })

  if (cfg.tier >= 7) {
    drawSymmetric(ctx, (c) => {
      drawFacetedGem(c, 200, 108, 5.5, 8.5, {
        light: '#ffffff', mid: cfg.gem, dark: cfg.d, glow: cfg.glow, shape: 'hex', ph
      })
    })
  }

  drawCrestPlaque(ctx, {
    y: 198, halfW: 29, halfH: 11.5, light: cfg.l, mid: cfg.m, dark: cfg.d,
    gemMid: cfg.gem, gemLight: '#ffffff', wings: cfg.tier >= 4, ph
  })

  if (cfg.glow) {
    for (let i = 0; i < 4; i++) {
      const a = ph + (i * Math.PI) / 2
      drawEnergySpark(ctx, CX + Math.cos(a) * 96, CY + Math.sin(a) * 96, 5 + pulse * 2.5, cfg.glow, 0.8)
    }
  }
  return true
}
