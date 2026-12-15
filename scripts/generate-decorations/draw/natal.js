// Despacho da categoria Natal: cada motivo tem o seu desenho.
import { drawSantaHat, drawReindeer } from './natal_chapeus.js'
import { drawWreath, drawStringLights, drawOrnamentBranch } from './natal_aros.js'
import { drawCandyCane, drawSnowflakes, drawGiftRibbon } from './natal_doces.js'

const DRAW_BY_MOTIF = {
  natal_gorro: drawSantaHat,
  natal_guirlanda: drawWreath,
  natal_pisca_pisca: drawStringLights,
  natal_bengala_doce: drawCandyCane,
  natal_flocos: drawSnowflakes,
  natal_bolas: drawOrnamentBranch,
  natal_laco: drawGiftRibbon,
  natal_rena: drawReindeer
}

export function drawNatal(ctx, preset, phase, rng) {
  const fn = DRAW_BY_MOTIF[preset.motif]
  if (!fn) throw new Error(`Moldura de Natal sem desenho: ${preset.motif}`)
  fn(ctx, preset, phase, rng)
}
