import type { SceneInput } from './milestoneScenes'
import { easeIn, prog, type Scene } from './sceneKit'
import { drawCaustics, drawDust, makeDust } from './lumenDust'
import { drawFacets, makeFacets } from './lumenFacets'
import { drawBeam, drawGem, makeGem } from './lumenGem'
import { drawKaleido, makeKaleido } from './lumenKaleido'
import { makeMesh } from './lumenMesh'
import { drawConverge, drawGlints, drawNova, makeNova } from './lumenNova'
import { drawLumenNumber, makeLumenNumber } from './lumenNumber'
import { cutTimes, drawBlades, drawCuts, drawMotes, makeBlades, makeMotes } from './lumenRefraction'
import { lumenStage, type LumenStage } from './lumenStage'
import { drawLasers, drawSparks, drawStone, makeStone } from './lumenStone'
import {
  backdropAt,
  fadeAt,
  LUMEN_IMPACT_MS,
  lumenCounts,
  quakeX,
  quakeY,
  whiteOut
} from './lumenTimeline'
import { drawArches, drawStreaks, drawVignette, makeTunnel } from './lumenTunnel'

/**
 * 70 · Diamante, "A catedral de luz": um feixe acende o diamante bruto, que
 * parte a luz em lâminas de arco-íris; os cortes fecham uma malha e a tela
 * se parte em facetas (impacto 1) que revelam um caleidoscópio; a câmera voa
 * por uma nave de cristal até a pedra bruta, que os feixes lapidam até
 * revelar o 70 (impacto 2); os feixes convergem nele numa supernova com
 * aberração cromática (impacto 3) e a poeira de diamante cai até apagar.
 * Montada uma vez, dentro do orçamento.
 */

export { LUMEN_IMPACT_MS, LUMEN_MS, LUMEN_TITLE_MS } from './lumenTimeline'

/** A câmera se aproxima do diamante enquanto a luz cresce. */
function pushIn(ctx: CanvasRenderingContext2D, st: LumenStage, t: number): void {
  const p = easeIn(prog(t, 300, LUMEN_IMPACT_MS))
  const zoom = 1 + 0.07 * p
  ctx.translate(st.cx, st.ny)
  ctx.rotate(0.025 * p)
  ctx.scale(zoom, zoom)
  ctx.translate(-st.cx, -st.ny)
}

export function lumenScene(s: SceneInput, r: () => number, c0: CanvasRenderingContext2D): Scene {
  const st = lumenStage(s)
  const counts = lumenCounts(s.budget)
  const back = c0.createRadialGradient(st.cx, st.ny, 0, st.cx, st.ny, st.reach)
  back.addColorStop(0, '#0a2230')
  back.addColorStop(0.55, '#040d16')
  back.addColorStop(1, '#010308')
  const mesh = makeMesh(st.gem * 0.75, st.reach, r)
  const gem = makeGem(st, r, c0)
  const blades = makeBlades(st, r, c0)
  const lit = cutTimes(mesh, blades)
  const motes = makeMotes(st, counts.motes, r)
  const pad = 30 * st.unit

  const drawBackdrop = (ctx: CanvasRenderingContext2D, a: number): void => {
    if (a <= 0) return
    ctx.globalAlpha = a
    ctx.fillStyle = back
    ctx.fillRect(-pad, -pad, st.w + pad * 2, st.h + pad * 2)
    ctx.globalAlpha = 1
  }
  /** Atos 1 e 2: feixe, diamante, lâminas, cortes e poeira. */
  const drawPrelude = (ctx: CanvasRenderingContext2D, t: number): void => {
    ctx.save()
    pushIn(ctx, st, t)
    ctx.save()
    ctx.translate(st.cx, st.ny)
    drawBlades(ctx, blades, t)
    drawCuts(ctx, st, mesh, lit, t)
    ctx.restore()
    drawGem(ctx, st, gem, t)
    ctx.save()
    ctx.translate(st.cx, st.ny)
    drawMotes(ctx, motes, blades, t)
    ctx.restore()
    drawBeam(ctx, st, gem, t)
    ctx.restore()
  }
  const facets = makeFacets(st, mesh, r, c0, (g) => {
    drawBackdrop(g, 1)
    drawPrelude(g, LUMEN_IMPACT_MS - 1)
  })
  const kaleido = makeKaleido(st, r)
  const tunnel = makeTunnel(st, r, c0)
  const stone = makeStone(st, counts.sparks, r, c0)
  const num = makeLumenNumber(st, s.level, r, c0)
  const nova = makeNova(st, counts.glints, r, c0)
  const dust = makeDust(st, counts.dust, r)

  /** Atos 3 a 7: tudo em volta do número (o ponto de fuga do túnel). */
  const drawAfter = (ctx: CanvasRenderingContext2D, t: number, fade: number): void => {
    drawKaleido(ctx, st, kaleido, t)
    drawVignette(ctx, st, tunnel, t)
    drawLumenNumber(ctx, st, num, t, fade)
    ctx.save()
    ctx.translate(st.cx, st.ny)
    drawStone(ctx, st, stone, t)
    drawLasers(ctx, st, stone, t)
    drawSparks(ctx, st, stone, t)
    ctx.restore()
    drawArches(ctx, st, tunnel, t)
    drawStreaks(ctx, st, tunnel, t)
    drawFacets(ctx, st, mesh, facets, t)
    ctx.save()
    ctx.translate(st.cx, st.ny)
    drawConverge(ctx, st, nova, t)
    drawGlints(ctx, st, nova, t)
    drawNova(ctx, st, nova, t)
    ctx.restore()
    drawCaustics(ctx, st, dust, t, fade)
    drawDust(ctx, st, dust, t, fade)
  }

  return {
    particles: motes.x.length + stone.sparkU.length + nova.ga.length + dust.x.length,
    draw: (ctx, t) => {
      const fade = fadeAt(t, s.durationMs)
      if (fade <= 0) return
      ctx.save()
      ctx.translate(quakeX(t) * st.unit, quakeY(t) * st.unit)
      drawBackdrop(ctx, backdropAt(t) * fade)
      if (t < LUMEN_IMPACT_MS) drawPrelude(ctx, t)
      else drawAfter(ctx, t, fade)
      const white = whiteOut(t)
      if (white > 0) {
        ctx.globalAlpha = white
        ctx.fillStyle = '#f0fdff'
        ctx.fillRect(-pad, -pad, st.w + pad * 2, st.h + pad * 2)
      }
      ctx.restore()
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
    }
  }
}
