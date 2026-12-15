import { SIZE, TAU, makeRng, clearInnerCenter } from './core.js'
import { drawRealFlames } from './flames.js'
import { drawEnergy } from './energy.js'
import { drawElementsNature } from './elements_nature.js'
import { drawCute } from './cute.js'
import { drawDocuraEncanto } from './sweet_glam.js'
import { drawAnime } from './anime.js'
import { drawFantasy } from './fantasy.js'
import { drawJapan } from './japan.js'
import { drawRetro } from './retro.js'
import { drawCyberpunk, drawDark, drawMinimal } from './cyber_dark_retro.js'
import { drawElosBrasoes } from './crests_orders.js'
import { drawNatal } from './natal.js'

const DRAW_BY_CATEGORY = {
  energia: drawEnergy,
  fofo: drawCute,
  docura_encanto: drawDocuraEncanto,
  cyberpunk: drawCyberpunk,
  fantasia: drawFantasy,
  sombrio: drawDark,
  anime: drawAnime,
  lendas_anime: drawAnime,
  elos_brasoes: drawElosBrasoes,
  cultura_japonesa: drawJapan,
  retro: drawRetro,
  minimalista: drawMinimal,
  natal: drawNatal
}

const HEADWEAR_MOTIFS = new Set([
  'luffy_gear', 'headband', 'ichigo_hollow', 'zoro_swords',
  'naruto_cabelo', 'goku_cabelo_ssj', 'goku_cabelo_base', 'luffy_gear5',
  'chopper_chapeu', 'law_chapeu', 'ace_chapeu', 'gojo_venda', 'sukuna_marcas',
  'akatsuki_nuvens', 'portal_torii', 'maneki_neko', 'daruma_sorte', 'mascara_oni',
  'sushi', 'capybara', 'duck_cloud', 'crown',
  'frieren_cajado', 'levi_tropa', 'saitama_heroi', 'guts_marca',
  'natal_gorro'
])

export function drawDecoration(ctx, preset, t) {
  ctx.clearRect(0, 0, SIZE, SIZE)
  const rng = makeRng(preset.id)
  const phase = t * TAU

  if (preset.motif === 'flames') {
    drawRealFlames(ctx, preset, phase, rng)
  } else if (preset.motif === 'smoke_neon' || preset.category === 'energia') {
    drawEnergy(ctx, preset, phase, rng)
  } else if (preset.category === 'elementos' || preset.category === 'natureza' || preset.motif === 'sakura' || preset.motif === 'floral_wreath') {
    drawElementsNature(ctx, preset, phase, rng)
  } else {
    const fn = DRAW_BY_CATEGORY[preset.category] || drawRetroMinimal
    fn(ctx, preset, phase, rng)
  }

  const clearR = preset.category === 'elos_brasoes' ? 90 : HEADWEAR_MOTIFS.has(preset.motif) ? 58 : 74
  clearInnerCenter(ctx, clearR)
}
