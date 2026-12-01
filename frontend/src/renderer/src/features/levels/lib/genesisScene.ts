import { makeGenesisArt } from './genesisArt'
import { baked, bakeTarget, bakeUntil, makeBakery } from './genesisBake'
import { drawAurora, drawRain, makeAurora } from './genesisAurora'
import {
  camBirth,
  camSky,
  clipFront,
  drawBang,
  drawFlashes,
  drawGrain,
  drawSparks,
  drawUniverse,
  drawVoid,
  makeSparks,
  type Cam
} from './genesisCosmos'
import { drawComet, drawNumber, makeComet } from './genesisComet'
import { diamondPoint, drawEclipse, makeEclipse } from './genesisEclipse'
import { drawGalaxies, makeGalaxies } from './genesisGalaxy'
import { drawPlanets, makePlanets } from './genesisPlanets'
import { makeShell, SHELL_GOLD, SHELL_PINK, SHELL_VIOLET } from './genesisShell'
import { drawNovas, makeNovas } from './genesisNova'
import { drawBeams, drawSky, leadPoints, makeSky } from './genesisSky'
import { genesisStage } from './genesisStage'
import { BANG_MS, fadeAt, genesisCounts, quake, SWAP_FROM, SWAP_TO } from './genesisTimeline'
import type { SceneInput } from './milestoneScenes'
import { prog, type Scene } from './sceneKit'

/**
 * 90 · Celestial, "Gênese": do nada ao universo inteiro. Um ponto dourado
 * pulsa no escuro e explode (Big Bang); nebulosas enchem a tela, a matéria
 * condensa em galáxias e a câmera mergulha no braço de uma delas; no céu
 * parado, as figuras dos marcos anteriores voltam como constelações gigantes
 * e se viram para o centro; planetas se alinham num eclipse total; um cometa
 * escreve o número estrela por estrela; supernovas em cadeia acabam num
 * clarão, a aurora desce e chove ouro. Montada uma vez, dentro do orçamento.
 */

export { BANG_MS as GENESIS_IMPACT_MS, GENESIS_MS, GENESIS_TITLE_MS } from './genesisTimeline'

export function genesisScene(s: SceneInput, r: () => number, c0: CanvasRenderingContext2D): Scene {
  const st = genesisStage(s)
  const counts = genesisCounts(s.budget)
  const bakery = makeBakery()
  const art = makeGenesisArt(st, r, c0, bakery)
  const shells = [SHELL_GOLD, SHELL_PINK, SHELL_VIOLET].map((c) => makeShell(r, c, bakery))
  const sparks = makeSparks(counts.sparks, r)
  const galaxies = makeGalaxies(r, counts.flyby, bakery)
  const sky = makeSky(st, r, bakery)
  const eclipse = makeEclipse(st, r, c0)
  const planets = makePlanets(r, bakery)
  const ends = { x: 0, y: 0 }
  diamondPoint(st, eclipse, ends)
  const comet = makeComet(st, s.level, counts.dust, { x0: ends.x, y0: ends.y }, r, c0)
  const novas = makeNovas(st, leadPoints(sky), counts.nova, r)
  const aurora = makeAurora(r, counts.rain, bakery)
  const cam: Cam = { zoom: 1, rot: 0, deep: 1, fil: 1, dust: 1, stars: 1, warp: 0 }
  /** O universo de fundo: o do nascimento cruza para o do céu durante o mergulho. */
  const universe = (ctx: CanvasRenderingContext2D, t: number, fade: number): void => {
    const k = prog(t, SWAP_FROM, SWAP_TO)
    if (k < 1) drawUniverse(ctx, st, art, t, camBirth(t, cam), fade)
    if (k > 0) drawUniverse(ctx, st, art, t, camSky(t, cam), fade * k)
    // As galáxias por cima da troca de fundo: a maior passa inteira pela câmera.
    if (k < 1) drawGalaxies(ctx, st, galaxies, t, camBirth(t, cam).rot)
  }
  const shake = { x: 0, y: 0 }
  return {
    particles:
      sparks.a.length +
      galaxies.fx.length +
      comet.dust.seed.length +
      novas.owner.length +
      aurora.fx.length,
    draw: (ctx, t) => {
      const fade = fadeAt(t, s.durationMs)
      if (fade <= 0) return
      if (!baked(bakery)) bakeUntil(bakery, bakeTarget(t))
      ctx.globalAlpha = Math.min(1, prog(t, 0, 140)) * fade
      ctx.fillStyle = '#000000'
      ctx.fillRect(0, 0, st.w, st.h)
      quake(t, shake)
      ctx.save()
      ctx.translate(shake.x * st.unit, shake.y * st.unit)
      if (t >= BANG_MS) {
        const clipped = clipFront(ctx, st, t)
        universe(ctx, t, fade)
        if (clipped) ctx.restore()
        drawBang(ctx, st, shells, t)
        drawSky(ctx, st, sky, t, fade)
        drawBeams(ctx, st, sky, t)
        drawEclipse(ctx, st, eclipse, t)
        drawPlanets(ctx, st, planets, t)
        drawAurora(ctx, st, aurora, t)
        drawNovas(ctx, st, novas, shells, t)
        drawNumber(ctx, st, comet, t, fade)
        drawComet(ctx, st, comet, t)
        drawRain(ctx, st, aurora, art.rain, t)
      }
      drawVoid(ctx, st, t)
      drawSparks(ctx, st, sparks, t)
      ctx.restore()
      drawGrain(ctx, st, art, t, fade)
      drawFlashes(ctx, st, t)
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
    }
  }
}
