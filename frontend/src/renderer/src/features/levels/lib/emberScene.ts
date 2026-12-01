import type { SceneInput } from './milestoneScenes'
import { prog, type Scene } from './sceneKit'
import { drawAshRain, drawMotes, drawSparks, makeMotes } from './emberAsh'
import { drawBreath, drawBurn, makeBurn } from './emberBurn'
import { drawDragon, makeDragon } from './emberDragon'
import { makeDragonArt } from './emberDragonArt'
import { drawBombs, drawColumn, drawPlume, makeBombs, type FlameArt } from './emberEruption'
import { makeEmberTex } from './emberTextures'
import { drawForgeBack, makeForge } from './emberForge'
import { drawPour, makePour } from './emberPour'
import { drawEmberGround, drawShock, makeEmberGround } from './emberGround'
import { drawEmberNumber, makeEmberNumber } from './emberNumber'
import { drawCoil, drawNova, makePhoenix } from './emberPhoenix'
import { drawEmberSky, drawHaze, makeEmberSky } from './emberSky'
import { drawVolcano, makeVolcano } from './emberVolcano'
import { primeGlows } from './emberGlow'
import { emberStage, type EmberStage } from './emberStage'
import {
  BURN_TO,
  EMBER_IMPACT_MS,
  NOVA_AT,
  emberCounts,
  fadeAt,
  flashAt,
  novaShakeAt,
  quakeAt,
  worldAt
} from './emberTimeline'

/**
 * 60 · Rubi, "A erupção do dragão": a planície vulcânica treme e racha em
 * rios de lava, o vulcão explode (coluna de fogo, bombas, raios, onda de
 * choque), um dragão de fogo sai da cratera e faz três passes até a cabeça
 * encher a tela e cuspir a parede de fogo (impacto 1): a imagem queima como
 * papel e mostra a forja, onde o metal branco vira o 60 e esfria até o rubi
 * facetado. O dragão se enrosca no número e detona numa fênix (impacto 2,
 * tremor no canvas); cinzas e brasas caem e tudo apaga.
 */

export { EMBER_IMPACT_MS, EMBER_MS, EMBER_TITLE_MS } from './emberTimeline'

/** Cores dos brilhos grandes (degradês criados na montagem). */
const GLOWS = ['#1a0302', '#7c3aed', '#818cf8', '#c2410c', '#dc2626', '#fb923c', '#fbbf24', '#fef3c7', '#fff7d6', '#ffffff']

/** Tremor da câmera: duas senoides por eixo, força em px. */
function shake(ctx: CanvasRenderingContext2D, t: number, px: number): void {
  if (px <= 0.05) return
  ctx.translate(
    px * (Math.sin(t * 0.091) + 0.6 * Math.sin(t * 0.217 + 1.3)),
    px * (Math.sin(t * 0.077 + 0.4) + 0.6 * Math.sin(t * 0.193))
  )
}

/** Depois do impacto a imagem antiga quase para (é o papel queimando). */
const paperTime = (t: number): number =>
  t < EMBER_IMPACT_MS ? t : EMBER_IMPACT_MS + (t - EMBER_IMPACT_MS) * 0.12

function backing(ctx: CanvasRenderingContext2D, st: EmberStage, k: number): void {
  ctx.globalAlpha = k
  ctx.fillStyle = '#060203'
  ctx.fillRect(0, 0, st.w, st.h)
  ctx.globalAlpha = 1
}

export function emberScene(s: SceneInput, r: () => number, c0: CanvasRenderingContext2D): Scene {
  const st = emberStage(s)
  primeGlows(c0, GLOWS)
  const counts = emberCounts(s.budget)
  const tex = makeEmberTex(r, c0)
  const flame: FlameArt = { hot: tex.flameHot, warm: tex.flameWarm, red: tex.flameRed, smoke: tex.smoke }
  const sky = makeEmberSky(st, r, c0, tex.fbm)
  const volcano = makeVolcano(st, r, tex)
  const ground = makeEmberGround(st, r, tex)
  const bombs = makeBombs(counts.bombs, r)
  const dragonArt = makeDragonArt(st.w, r, tex)
  const dragon = makeDragon(r, tex)
  const burn = makeBurn(st, r)
  const forge = makeForge(st, counts.meteors, r, tex, c0)
  const pour = makePour(st, r, tex)
  const num = makeEmberNumber(st, s.level, r, tex)
  const phoenix = makePhoenix(st.w, r, tex)
  const motes = makeMotes(counts.embers, r)
  const sparks = makeMotes(counts.sparks, r)
  const frame = { t: 0, fade: 1, ctx: c0 }

  const drawWorld = (ctx: CanvasRenderingContext2D, t: number): void => {
    const k = worldAt(t)
    const tw = paperTime(t)
    backing(ctx, st, k)
    ctx.save()
    shake(ctx, tw, quakeAt(tw) * 7 * st.unit)
    drawEmberSky(ctx, st, sky, tw, k)
    drawPlume(ctx, st, flame, tw, k)
    drawVolcano(ctx, st, volcano, tw, k)
    drawColumn(ctx, st, flame, tw, k)
    drawHaze(ctx, st, sky, k)
    drawEmberGround(ctx, st, ground, tw, k)
    drawShock(ctx, st, tex, tw, k)
    drawBombs(ctx, st, bombs, flame, tw, k)
    drawMotes(ctx, st, motes, tw, k, 1)
    drawDragon(ctx, st, dragon, dragonArt, tw, k)
    drawAshRain(ctx, st, tex.ash, tw, 0.5 * k)
    ctx.restore()
    drawBreath(ctx, st, flame, dragon, burn, t)
  }

  const drawForge = (): void => {
    const { t, fade, ctx } = frame
    ctx.save()
    shake(ctx, t, novaShakeAt(t) * 12 * st.unit)
    drawForgeBack(ctx, st, forge, t, fade)
    drawCoil(ctx, st, dragonArt, t, false)
    drawPour(ctx, st, pour, t, fade)
    drawEmberNumber(ctx, st, num, t, fade)
    drawCoil(ctx, st, dragonArt, t, true)
    drawSparks(ctx, st, sparks, t, fade)
    drawNova(ctx, st, phoenix, t, fade)
    drawMotes(ctx, st, motes, t, 0, fade)
    drawAshRain(ctx, st, tex.ash, t, 0.6 * fade * prog(t, NOVA_AT + 100, NOVA_AT + 700))
    ctx.restore()
  }

  return {
    particles: counts.embers + counts.bombs + counts.sparks + counts.meteors,
    draw: (ctx, t) => {
      const fade = fadeAt(t, s.durationMs)
      if (fade <= 0) return
      frame.t = t
      frame.fade = fade
      frame.ctx = ctx
      if (t < BURN_TO) drawWorld(ctx, t)
      if (t >= BURN_TO) drawForge()
      else if (t >= EMBER_IMPACT_MS) drawBurn(ctx, st, flame, burn, t, drawForge)
      const f = flashAt(t, EMBER_IMPACT_MS)
      if (f > 0) {
        ctx.globalCompositeOperation = 'lighter'
        ctx.globalAlpha = f
        ctx.fillStyle = '#fff7e0'
        ctx.fillRect(0, 0, st.w, st.h)
      }
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
    }
  }
}
