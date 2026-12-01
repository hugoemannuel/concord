import { makeGeodeArt } from './geodeArt'
import {
  drawColossusBody,
  drawColossusLight,
  drawFist,
  drawShoulderDust,
  makeColossus
} from './geodeColossus'
import { drawEruption, makeEruption } from './geodeErupt'
import { drawCavern, drawShafts, makeCavern } from './geodeFall'
import { drawGlass, glassParticles, makeGlass } from './geodeGlass'
import { drawLantern, makeLantern } from './geodeLantern'
import { drawMonolith, makeMonolith, monoParticles } from './geodeMonolith'
import { makeGeodeNumber } from './geodeNumber'
import { drawRift, makeRift } from './geodeRift'
import { drawSong, makeSong } from './geodeSong'
import { geodeStage, type GeodeStage } from './geodeStage'
import {
  DETONATE_AT,
  diveFlash,
  DIVE_FLASH,
  fadeAt,
  FALL_DEPTH,
  fallDepth,
  fallSpeed,
  freezeAt,
  FREEZE_TO,
  geodeCounts,
  GEODE_IMPACT_MS,
  REFORM_AT,
  shakeOffset,
  whiteOut
} from './geodeTimeline'
import type { SceneInput } from './milestoneScenes'
import { prog, type Scene } from './sceneKit'

/**
 * 50 · Ametista, "O coração do geodo": o chão escuro racha em fendas roxas e
 * cede; a câmera cai pelo geodo entre paredes de cristal em paralaxe e pousa
 * no fundo, onde os cristais explodem em cadeia com relâmpagos; um colosso
 * acorda na parede e soca a tela, que racha como vidro (impacto 1). Atrás
 * dos cacos, raios talham o número num monólito, que detona: os estilhaços
 * congelam no ar (o tempo para), giram e se remontam no número de cristal
 * com a coroa (impacto 2). Os cristais cantam, a poeira cai e tudo apaga.
 */

export { GEODE_IMPACT_MS, GEODE_MS, GEODE_TITLE_MS } from './geodeTimeline'

function fill(
  ctx: CanvasRenderingContext2D,
  st: GeodeStage,
  color: string,
  a: number,
  op: GlobalCompositeOperation = 'source-over'
): void {
  if (a <= 0.002) return
  ctx.globalCompositeOperation = op
  ctx.globalAlpha = Math.min(1, a)
  ctx.fillStyle = color
  ctx.fillRect(0, 0, st.w, st.h)
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

/** O tempo parado: tira a cor e esfria a imagem; quando solta, a cor volta num golpe magenta. */
function drawFreeze(ctx: CanvasRenderingContext2D, st: GeodeStage, t: number): void {
  const f = freezeAt(t)
  fill(ctx, st, '#808080', 0.85 * f, 'saturation')
  fill(ctx, st, '#0c2a40', 0.55 * f, 'lighter')
  const back = t >= FREEZE_TO ? 1 - prog(t, FREEZE_TO, FREEZE_TO + 280) : 0
  fill(ctx, st, '#be185d', 0.4 * back, 'lighter')
}

export function geodeScene(s: SceneInput, r: () => number, c0: CanvasRenderingContext2D): Scene {
  const st = geodeStage(s)
  const counts = geodeCounts(s.budget)
  const art = makeGeodeArt(st, r)
  const cav = makeCavern(st, c0)
  const rift = makeRift(st, counts.pebbles, r, c0)
  const erupt = makeEruption(st, counts.chips, r)
  const col = makeColossus(st, c0, r)
  const num = makeGeodeNumber(st, s.level, r)
  const mono = makeMonolith(st, counts.shards, r, c0)
  const song = makeSong(st, counts.dust, r, c0)
  const glass = makeGlass(st, counts.glass, col.hitX, col.hitY, r, c0)
  const lantern = makeLantern(st)
  const behind = (ctx: CanvasRenderingContext2D, t: number): void => drawColossusBody(ctx, st, col, t)
  const none = (): void => {}

  /** Tudo antes do soco (também pintado no quadro congelado do vidro). */
  const drawWorld = (ctx: CanvasRenderingContext2D, t: number): void => {
    ctx.save()
    ctx.translate(shakeOffset(t, 0) * st.unit, shakeOffset(t, 1) * st.unit)
    if (t < DIVE_FLASH[2]) drawRift(ctx, st, rift, t)
    else {
      drawCavern(ctx, st, art, cav, fallDepth(t), fallSpeed(t), t, behind)
      drawLantern(ctx, st, lantern, t, fallDepth(t))
      drawEruption(ctx, st, art, erupt, t)
      drawColossusLight(ctx, st, col, t)
      drawShoulderDust(ctx, st, col, song.dust, t)
      drawFist(ctx, col, t)
    }
    ctx.restore()
    fill(ctx, st, '#e9b8ff', diveFlash(t))
  }

  /** O salão do monólito, o número e a ressonância (depois do soco). */
  const drawAfter = (ctx: CanvasRenderingContext2D, t: number): void => {
    ctx.save()
    ctx.translate(shakeOffset(t, 0) * st.unit, shakeOffset(t, 1) * st.unit)
    drawCavern(ctx, st, art, cav, FALL_DEPTH, 0, t, none)
    fill(ctx, st, '#05010a', 0.55)
    drawShafts(ctx, st, cav, t, 1)
    drawMonolith(ctx, st, mono, num, t)
    drawSong(ctx, st, song, num, t, 1)
    ctx.restore()
    drawFreeze(ctx, st, t)
    drawGlass(ctx, st, glass, t, drawWorld)
  }

  return {
    particles:
      counts.pebbles +
      counts.chips +
      glassParticles(glass) +
      monoParticles(mono) +
      song.dust.length / 6,
    draw: (ctx, t) => {
      const fade = fadeAt(t, s.durationMs)
      if (fade <= 0) return
      if (t < GEODE_IMPACT_MS) drawWorld(ctx, t)
      else drawAfter(ctx, t)
      fill(ctx, st, '#fdf4ff', whiteOut(t, GEODE_IMPACT_MS))
      fill(ctx, st, '#fdf4ff', whiteOut(t, DETONATE_AT, 0.18))
      fill(ctx, st, '#fbcfe8', whiteOut(t, REFORM_AT, 0.2))
      // O fim apaga tudo o que já foi desenhado no quadro.
      fill(ctx, st, '#000000', 1 - fade, 'destination-out')
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
    }
  }
}
