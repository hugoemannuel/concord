import { bakeAt, makeApexBakery } from './apexBake'
import { drawBreak, drawPoint, makeBreak } from './apexBreak'
import { drawConverge, makeConverge } from './apexConverge'
import { drawCrown, makeCrown } from './apexCrown'
import { makeEssences } from './apexEssence'
import { TONES } from './apexPalette'
import { makeCloudTile, makeGlow } from './apexPaint'
import { drawSeals, makeSeals } from './apexSeals'
import { makeShell } from './apexShell'
import { drawAurora, drawFireworks, drawNova, drawNovaFlash, makeSky } from './apexSky'
import { apexStage } from './apexStage'
import { drawGlory, drawSpheres, makeThrone } from './apexThrone'
import { apexCounts, CORONATION_MS, fadeAt, quake, SEAL_AT } from './apexTimeline'
import { drawVoyage, makeWarp } from './apexVoyage'
import { drawWings, makeWings } from './apexWings'
import { drawWord, makeWord } from './apexWord'
import { makeWorlds } from './apexWorlds'
import type { SceneInput } from './milestoneScenes'
import { prog, type Scene } from './sceneKit'

/**
 * 100 · Lendário, "A coroação": o grande final da série. Nove selos acendem
 * em círculo; a câmera atravessa os nove mundos dos marcos por portais, cada
 * passagem mais rápida; as essências deles espiralam para um núcleo enquanto a
 * tela racha, parte e queima; tudo colapsa num ponto, um batimento, e a
 * supernova de arco-íris forja a coroa que crava sobre LENDÁRIO, letra por
 * letra, com asas de luz, aurora e fogos nas nove cores; os mundos viram
 * esferas orbitando o trono. Montada uma vez, dentro do orçamento.
 */

export { APEX_MS, APEX_TITLE_MS, CORONATION_MS as APEX_IMPACT_MS } from './apexTimeline'

export function apexScene(s: SceneInput, r: () => number, c0: CanvasRenderingContext2D): Scene {
  const st = apexStage(s)
  const counts = apexCounts(s.budget)
  const bakery = makeApexBakery()
  const tile = makeCloudTile(r, bakery)
  const rims = TONES.map((tone, i) => makeShell(bakery, SEAL_AT[i] - 40, Math.floor(r() * 1e9), tone.color))
  const glows = TONES.map((tone) => makeGlow(tone.color))
  const white = makeGlow('#ffffff')
  const gold = makeGlow('#ffd66b')
  const seals = makeSeals()
  const worlds = makeWorlds(st, bakery, tile, r, counts.coins)
  const warp = makeWarp(bakery, Math.floor(r() * 1e9))
  const essences = makeEssences(bakery)
  const cv = makeConverge(bakery, r, counts.motes)
  const brk = makeBreak(st, bakery, r, counts.chips)
  const word = makeWord(st, bakery, c0)
  const crown = makeCrown(st, bakery, word.width)
  const wings = makeWings(st, bakery, Math.floor(r() * 1e9))
  const sky = makeSky(st, bakery, r, counts.sparks)
  const throne = makeThrone(st, bakery, r, counts.rain, crown.seatY - crown.half * 0.3)
  const shake = { x: 0, y: 0 }
  /** A coroação e o trono, de trás para a frente. */
  const coronation = (ctx: CanvasRenderingContext2D, t: number): void => {
    drawAurora(ctx, st, sky, t)
    drawGlory(ctx, st, throne, t)
    drawNova(ctx, st, rims, glows, white, t)
    drawFireworks(ctx, st, sky, glows, t)
    drawSpheres(ctx, st, throne, worlds, glows, t, false)
    drawWings(ctx, st, wings, t)
    drawCrown(ctx, st, crown, gold, rims[1], t)
    drawWord(ctx, st, word, rims, t)
    drawSpheres(ctx, st, throne, worlds, glows, t, true)
  }
  /** Do chamado ao silêncio. */
  const journey = (ctx: CanvasRenderingContext2D, t: number): void => {
    drawVoyage(ctx, st, worlds, rims, glows, warp, t)
    drawSeals(ctx, st, seals, rims, glows, white, t)
    drawConverge(ctx, st, cv, worlds, rims, essences, glows, white, t)
    drawBreak(ctx, st, brk, t)
    drawPoint(ctx, st, gold, rims[1], t)
  }
  return {
    particles: counts.coins + counts.motes + counts.sparks + counts.rain + counts.chips,
    draw: (ctx, t) => {
      const fade = fadeAt(t, s.durationMs)
      if (fade <= 0) return
      bakeAt(bakery, t)
      ctx.globalAlpha = Math.min(1, prog(t, 0, 220)) * fade
      ctx.fillStyle = '#020104'
      ctx.fillRect(0, 0, st.w, st.h)
      ctx.globalAlpha = 1
      quake(t, shake)
      ctx.save()
      ctx.translate(shake.x * st.unit, shake.y * st.unit)
      if (t < CORONATION_MS) journey(ctx, t)
      else coronation(ctx, t)
      ctx.restore()
      drawNovaFlash(ctx, st, t)
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
    }
  }
}
