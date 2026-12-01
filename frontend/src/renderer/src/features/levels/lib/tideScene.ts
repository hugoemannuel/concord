import type { SceneInput } from './milestoneScenes'
import { easeIn, prog, type Scene } from './sceneKit'
import { makeTideArt } from './tideArt'
import {
  drawCurtain,
  drawImpact,
  drawLens,
  drawSheets,
  drawSplash,
  drawWhite,
  makeBurst,
  makeLens,
  makeSplash
} from './tideCrash'
import { makeCrashArt } from './tideCrashArt'
import { drawDeep, makeDeep } from './tideDeep'
import { makeDeepArt } from './tideDeepArt'
import { makeLeviathan } from './tideLeviathan'
import { drawTideNumber, makeTideNumber } from './tideNumber'
import { drawCalmRings, drawImpactRing, drawShatterRing, drawTitleRing } from './tideRings'
import { drawBubbles, drawSchool, makeBubbles, makeSchool } from './tideSchool'
import { drawShards, makeShards } from './tideShards'
import { drawLighthouse, drawSailboat, drawShore, makeShore } from './tideShore'
import { tideStage, type TideStage } from './tideStage'
import { boltFlash, drawRain, drawSeaFront, drawStormBack, makeStorm, waveBase } from './tideStorm'
import { fadeAt, stormAt, TIDE_IMPACT_MS, tideCounts } from './tideTimeline'
import { drawTube, makeTube } from './tideTube'
import { crestAt, drawWaves, makeWaves, type WaveHooks } from './tideWave'

/**
 * 40 · Safira, "Tsunami de safira": a noite cai, o mar recua e deixa a areia
 * brilhando, o farol varre o mar; três paredes de água sobem do horizonte,
 * a da frente quebra e levanta um veleiro, e os raios mostram o leviatã lá
 * dentro; a crista dobra por cima da câmera e o tubo fecha (o impacto):
 * branco, explosão, anel de choque, a cortina de bolhas sobe e mostra o fundo
 * do mar, onde o número de água aparece. O olho do leviatã passa atrás dele,
 * o cardume explode e volta em coroa, a varrida solta estilhaços de safira; na
 * calmaria os anéis se abrem. Montada uma vez, dentro do orçamento.
 */

export { TIDE_IMPACT_MS, TIDE_MS, TIDE_TITLE_MS } from './tideTimeline'

/** A câmera se aproxima e inclina enquanto a onda cresce (a onda "vem para cima"). */
function pushIn(ctx: CanvasRenderingContext2D, st: TideStage, t: number): void {
  const p = easeIn(prog(t, 850, TIDE_IMPACT_MS))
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
  const crashArt = makeCrashArt(st, r)
  const lev = makeLeviathan()
  const storm = makeStorm(st, r)
  const shore = makeShore(st, art, r)
  const waves = makeWaves(st, r, c0, deepArt.caustic.canvas, crashArt.chunk)
  const tube = makeTube(st, r, c0, crashArt.chunk)
  const deep = makeDeep(st, deepArt, r, c0)
  const fish = makeSchool(counts.fish, r, st.unit)
  const bubbles = makeBubbles(st, counts.bubbles, r)
  const splash = makeSplash(counts.splash, r)
  const lens = makeLens(st, counts.lens, r)
  const burst = makeBurst(st, r)
  const shards = makeShards(st, counts.shards, r)
  const num = makeTideNumber(st, s.level, counts.drips, deepArt.caustic, c0)
  const hooks: WaveHooks = {
    beforeFront: (ctx, t, k) => drawLighthouse(ctx, st, shore, t, k),
    onFront: (ctx, layer, t, k) =>
      drawSailboat(ctx, st, t, waveBase(st, t), crestAt(layer, 0.66), k)
  }
  const drawAbove = (ctx: CanvasRenderingContext2D, t: number, k: number): void => {
    ctx.save()
    pushIn(ctx, st, t)
    drawStormBack(ctx, st, art, storm, t, k)
    drawWaves(ctx, st, waves, lev, hooks, t, boltFlash(t), k)
    drawSeaFront(ctx, st, t, k)
    drawShore(ctx, st, art, shore, t, waveBase(st, t), k)
    ctx.restore()
    drawRain(ctx, st, art, t, k)
    drawTube(ctx, st, tube, t)
  }
  const drawBelow = (ctx: CanvasRenderingContext2D, t: number, fade: number): void => {
    drawDeep(ctx, st, deepArt, deep, lev, t, fade)
    drawBubbles(ctx, bubbles, art.bubble, t, fade)
    drawSchool(ctx, st, fish, deepArt.fish, t, fade, false)
    drawCurtain(ctx, st, crashArt, t)
    drawTitleRing(ctx, st, t, fade)
    drawTideNumber(ctx, st, num, t, fade)
    drawShatterRing(ctx, st, t, fade)
    drawShards(ctx, st, shards, t, fade)
    drawSchool(ctx, st, fish, deepArt.fish, t, fade, true)
    drawCalmRings(ctx, st, t, fade)
    drawImpactRing(ctx, st, t)
    drawImpact(ctx, st, burst, t)
    drawSplash(ctx, st, art, splash, t, fade)
    drawSheets(ctx, st, crashArt, burst, t, fade)
  }
  return {
    particles:
      fish.length +
      bubbles.length +
      splash.v.length +
      lens.length +
      num.drips.length / 2 +
      shards.x.length,
    draw: (ctx, t) => {
      const fade = fadeAt(t, s.durationMs)
      if (fade <= 0) return
      const k = stormAt(t) * fade
      if (k > 0) drawAbove(ctx, t, k)
      if (t >= TIDE_IMPACT_MS) drawBelow(ctx, t, fade)
      drawLens(ctx, art, lens, t, fade)
      drawWhite(ctx, st, t)
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
    }
  }
}
