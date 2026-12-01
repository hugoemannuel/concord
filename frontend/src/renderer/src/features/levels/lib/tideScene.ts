import type { SceneInput } from './milestoneScenes'
import { easeIn, prog, type Scene } from './sceneKit'
import { makeTideArt } from './tideArt'
import { drawFoam, drawImpactFlash, drawLens, drawSplash, makeLens, makeSplash } from './tideCrash'
import { drawCalmRings, drawDeep, makeDeep } from './tideDeep'
import { makeDeepArt } from './tideDeepArt'
import { makeLeviathan } from './tideLeviathan'
import { drawTideNumber, drawTitleBurst, makeTideNumber } from './tideNumber'
import { drawBubbles, drawSchool, makeBubbles, makeSchool } from './tideSchool'
import { tideStage, type TideStage } from './tideStage'
import { boltFlash, drawRain, drawSeaFront, drawStormBack, makeStorm } from './tideStorm'
import { CRASH_FULL, DEEP_FROM, fadeAt, stormAt, tideCounts } from './tideTimeline'
import { drawWaves, makeWaves } from './tideWave'

/**
 * 40 · Safira, "Tsunami de safira": a noite cai sobre o mar, relâmpagos
 * clareiam as nuvens e a chuva; três paredes de água sobem do horizonte e os
 * raios mostram o leviatã dentro da onda; a onda quebra sobre a tela (o
 * impacto), a espuma passa pela câmera e, no fundo do mar, raios de luz,
 * cáusticas e um cardume luminoso rodopiam em volta do número de água,
 * enquanto o leviatã passa atrás. Na calmaria o brilho varre o número e os
 * anéis se abrem. Montada uma vez (peças pré-desenhadas), dentro do orçamento.
 */

export { TIDE_IMPACT_MS, TIDE_MS, TIDE_TITLE_MS } from './tideTimeline'

/** A câmera se aproxima e inclina enquanto a onda cresce (a onda "vem para cima"). */
function pushIn(ctx: CanvasRenderingContext2D, st: TideStage, t: number): void {
  const p = easeIn(prog(t, 850, CRASH_FULL))
  const zoom = 1 + 0.14 * p
  ctx.translate(st.cx, st.h * 0.3)
  ctx.rotate(-0.03 * p)
  ctx.scale(zoom, zoom)
  ctx.translate(-st.cx, -st.h * 0.3)
}

export function tideScene(s: SceneInput, r: () => number, c0: CanvasRenderingContext2D): Scene {
  const st = tideStage(s)
  const counts = tideCounts(s.budget)
  const art = makeTideArt(st, r)
  const deepArt = makeDeepArt(st, r)
  const lev = makeLeviathan()
  const storm = makeStorm(st, r)
  const waves = makeWaves(st, r, c0)
  const deep = makeDeep(st, deepArt, r, c0)
  const fish = makeSchool(counts.fish, r, st.unit)
  const bubbles = makeBubbles(st, counts.bubbles, r)
  const splash = makeSplash(counts.splash, r)
  const lens = makeLens(st, counts.lens, r)
  const num = makeTideNumber(st, s.level, counts.drips, deepArt.caustic, c0)
  return {
    particles: fish.length + bubbles.length + splash.v.length + lens.length + num.drips.length / 2,
    draw: (ctx, t) => {
      const fade = fadeAt(t, s.durationMs)
      if (fade <= 0) return
      const k = stormAt(t) * fade
      if (k > 0) {
        ctx.save()
        pushIn(ctx, st, t)
        drawStormBack(ctx, st, art, storm, t, k)
        drawWaves(ctx, st, waves, lev, t, boltFlash(t), k)
        drawSeaFront(ctx, st, t, k)
        ctx.restore()
        drawRain(ctx, st, art, t, k)
      }
      if (t >= DEEP_FROM) {
        drawDeep(ctx, st, deepArt, deep, lev, t, fade)
        drawBubbles(ctx, bubbles, art.bubble, t, fade)
        drawSchool(ctx, st, fish, deepArt.fish, t, fade, false)
        drawTitleBurst(ctx, st, t, fade)
        drawTideNumber(ctx, st, num, t, fade)
        drawSchool(ctx, st, fish, deepArt.fish, t, fade, true)
        drawCalmRings(ctx, st, t, fade)
      }
      drawFoam(ctx, st, art, t)
      drawImpactFlash(ctx, st, t)
      drawSplash(ctx, st, art, splash, t, fade)
      drawLens(ctx, art, lens, t, fade)
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
    }
  }
}
