import { CX, CY, TAU, hexToRgba } from './core.js'
import {
  drawSymmetric, drawAuraHalo, drawPaintedMist, drawBeveledRing,
  drawFacetedGem, drawCrestPlaque, drawSculptedWing, metalGrad, RING_R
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

/** Desenha os 10 brasões ranqueados estilo LoL (Ferro a Desafiante) contornando perfeitamente o avatar (R=96.5). */
export function drawRankedElo(ctx, item, ph) {
  const cfg = ELO_CONFIGS[item.motif]
  if (!cfg) return false

  const pulse = 0.5 + 0.5 * Math.sin(ph)
  if (cfg.glow) {
    drawAuraHalo(ctx, { color: cfg.glow, innerR: 84, outerR: 124, alpha: 0.36 + pulse * 0.18 })
  }
  if (cfg.tier >= 7) {
    drawPaintedMist(ctx, ph, {
      primary: cfg.glow,
      secondary: cfg.tier === 10 ? '#fde047' : cfg.gem,
      count: 8,
      baseR: 97,
      spread: 17,
      alpha: 0.52
    })
  }

  // Ombreiras e asas laterais esculpidas conforme o tier ranqueado
  drawSymmetric(ctx, (c) => {
    if (cfg.tier === 1) {
      // Ferro: placas brutas de ferro fundido com chanfros angulares e parafusos forjados
      drawSculptedWing(c, [[212, 100], [236, 92], [234, 136], [222, 148], [210, 142]], {
        light: cfg.l, mid: cfg.m, dark: cfg.d
      })
      // Rebites de ferro fundido
      c.fillStyle = '#09090b'
      c.beginPath(); c.arc(224, 114, 2.8, 0, TAU); c.fill()
      c.fillStyle = cfg.l
      c.beginPath(); c.arc(223, 113, 1.4, 0, TAU); c.fill()
    } else if (cfg.tier === 2) {
      // Bronze: lâminas duplas angulares de bronze e cobre batido
      drawSculptedWing(c, [[210, 88], [238, 76], [234, 118], [212, 122]], {
        light: cfg.l, mid: cfg.m, dark: cfg.d
      })
      drawSculptedWing(c, [[212, 124], [236, 134], [224, 162], [206, 154]], {
        light: cfg.l, mid: cfg.m, dark: cfg.d
      })
    } else if (cfg.tier === 3) {
      // Prata: asas heráldicas em tripla pena de prata polida com chanfro brilhante
      drawRibbedFeatherWing(c, -Math.PI * 0.18, Math.PI * 0.16, 96, 126, 3, {
        light: cfg.l, mid: cfg.m, dark: cfg.d, sweepDir: 1
      })
      drawSculptedWing(c, [[210, 136], [236, 154], [218, 178], [200, 164]], {
        light: cfg.l, mid: cfg.m, dark: cfg.d
      })
    } else if (cfg.tier === 4) {
      // Ouro: asas majestosas de ouro demaciano com volutas, filigrana e penas superiores
      drawRibbedFeatherWing(c, -Math.PI * 0.22, Math.PI * 0.16, 96, 128, 4, {
        light: cfg.l, mid: cfg.m, dark: cfg.d, energy: cfg.glow, sweepDir: 1
      })
      // Asa superior curvada de ouro
      drawSculptedWing(c, [[212, 74], [238, 54], [232, 88], [214, 94]], {
        light: cfg.l, mid: cfg.m, dark: cfg.d
      })
      drawSculptedWing(c, [[208, 140], [235, 158], [218, 184], [196, 172]], {
        light: cfg.l, mid: cfg.m, dark: cfg.d
      })
      drawVoluteScroll(c, 218, 88, 7.5, -1, { light: cfg.l, mid: cfg.m, dark: cfg.d })
    } else if (cfg.tier <= 6) {
      // Platina e Esmeralda: asas aerodinâmicas com canais de energia luminosa e pontas de cristal
      drawRibbedFeatherWing(c, -Math.PI * 0.28, Math.PI * 0.18, 96, 130, 5, {
        light: cfg.l, mid: cfg.m, dark: cfg.d, energy: cfg.glow, sweepDir: 1
      })
      drawSculptedWing(c, [[208, 64], [238, 44], [232, 82], [212, 90]], {
        light: cfg.l, mid: cfg.m, dark: cfg.d, energy: cfg.glow
      })
      drawSculptedWing(c, [[206, 144], [236, 164], [218, 192], [194, 178]], {
        light: cfg.l, mid: cfg.m, dark: cfg.d
      })
      drawVoluteScroll(c, 218, 82, 7.5, -1, { light: cfg.l, mid: cfg.m, dark: cfg.d })
    } else {
      // Diamante, Mestre, Grão-Mestre e Desafiante: asas grandiosas completas multi-camada
      drawRibbedFeatherWing(c, -Math.PI * 0.38, Math.PI * 0.22, 96, 134, 7, {
        light: cfg.l, mid: cfg.m, dark: cfg.d, energy: cfg.glow, sweepDir: 1
      })
      // Esporas/garras celestes superiores
      drawSculptedWing(c, [[206, 52], [238, 28], [232, 72], [212, 80]], {
        light: cfg.l, mid: cfg.m, dark: cfg.d, energy: cfg.glow
      })
      drawSculptedWing(c, [[202, 150], [236, 176], [214, 206], [188, 186]], {
        light: cfg.l, mid: cfg.m, dark: cfg.d
      })
      drawVoluteScroll(c, 220, 84, 8, -1, { light: cfg.l, mid: cfg.m, dark: cfg.d })
    }
  })

  // Coroa / crista superior
  if (cfg.tier >= 2) {
    drawSymmetric(ctx, (c) => {
      // Spikes da coroa
      drawSculptedWing(c, [[124, 24], [144, 4], [152, 22], [132, 28]], {
        light: cfg.l, mid: cfg.m, dark: cfg.d, energy: cfg.glow
      })
      if (cfg.tier >= 7) {
        // Ponta secundária da coroa
        drawSculptedWing(c, [[146, 20], [168, 8], [164, 26], [148, 28]], {
          light: cfg.l, mid: cfg.m, dark: cfg.d, energy: cfg.glow
        })
      }
    })
  }
  if (cfg.tier === 10) {
    // Desafiante: asas celestes adicionais de ouro e cristal turquesa varrendo o topo
    drawSymmetric(ctx, (c) => {
      drawSculptedWing(c, [[138, 20], [186, 4], [174, 24], [146, 28]], {
        light: '#fef9c3', mid: '#06b6d4', dark: '#083344', energy: '#22d3ee'
      })
    })
  }

  // Anel central beveled em R=96.5 (circunda o avatar perfeitamente)
  drawBeveledRing(ctx, {
    r: RING_R,
    width: cfg.tier >= 8 ? 10.5 : 9.5,
    light: cfg.l,
    mid: cfg.m,
    dark: cfg.d,
    notches: cfg.tier <= 3 ? 6 : 8,
    rivets: cfg.tier >= 5 ? 8 : 4,
    glowColor: cfg.glow,
    glowAlpha: 0.38
  })

  // Gema no topo central
  drawFacetedGem(ctx, CX, 17, cfg.tier >= 6 ? 8.5 : 6.5, cfg.tier >= 6 ? 13 : 9, {
    light: '#ffffff', mid: cfg.gem, dark: cfg.d, glow: cfg.glow,
    shape: cfg.tier >= 6 ? 'kite' : 'diamond', ph
  })

  // Gemas laterais nos tiers altos (Diamante, Mestre, GM, Desafiante)
  if (cfg.tier >= 7) {
    drawSymmetric(ctx, (c) => {
      drawFacetedGem(c, 224, 116, 6, 9.5, {
        light: '#ffffff', mid: cfg.gem, dark: cfg.d, glow: cfg.glow, shape: 'hex', ph
      })
    })
  }

  // Placa heráldica na base do anel (y=217)
  drawCrestPlaque(ctx, {
    y: 217, halfW: 32, halfH: 11.5, light: cfg.l, mid: cfg.m, dark: cfg.d,
    gemMid: cfg.gem, gemLight: '#ffffff', wings: cfg.tier >= 4, ph
  })

  // Faíscas de energia orbital
  if (cfg.glow) {
    for (let i = 0; i < 4; i++) {
      const a = ph + (i * Math.PI) / 2
      drawEnergySpark(ctx, CX + Math.cos(a) * 102, CY + Math.sin(a) * 102, 5 + pulse * 2.5, cfg.glow, 0.8)
    }
  }
  return true
}
