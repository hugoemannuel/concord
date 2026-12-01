import type { SceneInput } from './milestoneScenes'
import { easeIn, easeInOut, prog, window4, type Scene } from './sceneKit'
import { bloom, makeVoidArt, type VoidArt } from './voidArt'
import { drawDebris, drawSparks, makeEjecta } from './voidEjecta'
import { drawGrid, makeGrid, type Warp } from './voidGrid'
import { drawHoleBack, drawHoleFront, type HoleLook } from './voidHole'
import { drawInflow, drawRebirth, makeMotes } from './voidMotes'
import { drawVoidNumber, makeVoidNumber } from './voidNumber'
import { drawBodies, drawThreads, makeBodies } from './voidPlanet'
import { drawBeam, drawSnap, makeQuasar } from './voidQuasar'
import { drawCrtBand, drawGlints, drawSilence, makeGlints } from './voidSilence'
import { drawSky, makeSky, type Bend } from './voidSky'
import { voidStage, type VoidStage } from './voidStage'
import {
  COLLAPSE_FROM,
  crtAt,
  bulgeAt,
  diskAt,
  fadeAt,
  fallAt,
  FALL_FROM,
  formAt,
  jetsAt,
  pullAt,
  QUASAR_MS,
  quasarFlashAt,
  rebornHoleAt,
  snapAt,
  redshiftAt,
  RING_FROM,
  shakeAt,
  TUNNEL_FROM,
  VOID_IMPACT_MS,
  voidCounts,
  whiteAt,
  WHITE_HOLE_MS,
  zoomAt
} from './voidTimeline'
import { drawTunnel, drawWallStreaks, makeTunnel } from './voidTunnel'
import { drawAfterglow, makeAfterglow } from './voidAfterglow'
import { drawStreams, makeStreams } from './voidStreams'
import { drawBirthSparks, drawWhiteHole } from './voidWhiteHole'

/**
 * 80 · Obsidiana, "Horizonte de eventos": espaço fundo com a malha do
 * espaço-tempo quase invisível e um planeta com lua; as estrelas são
 * arrastadas para um ponto, o buraco negro nasce (funil na malha, disco,
 * jatos, anel de Einstein) e despedaça o planeta em fios. A câmera cai, tudo
 * estica e avermelha, a imagem fecha numa linha e, no horizonte, silêncio:
 * preto e um traço branco que vira ponto. O ponto estoura no buraco de
 * minhoca; a saída é um buraco branco que cospe tudo de volta e a matéria
 * vira o 80 de obsidiana. O buraco colapsa atrás do número e dispara o feixe
 * do quasar, a malha estala em ondas e a poeira de estrelas assenta.
 */

export { VOID_IMPACT_MS, VOID_MS, VOID_TITLE_MS } from './voidTimeline'

/** A queda: a câmera é puxada para o centro, gira e a imagem achata no fim. */
function fallCamera(ctx: CanvasRenderingContext2D, st: VoidStage, t: number): void {
  // Um avanço lento já na deriva e, na queda, a câmera puxada para dentro.
  const zoom = zoomAt(t) * (1 + 0.07 * easeInOut(prog(t, 0, FALL_FROM)))
  ctx.translate(st.cx, st.ny)
  ctx.rotate(0.6 * easeIn(fallAt(t)))
  ctx.scale(zoom, zoom * crtAt(t))
  ctx.translate(-st.cx, -st.ny)
}

function redshift(ctx: CanvasRenderingContext2D, st: VoidStage, t: number): void {
  const k = redshiftAt(t)
  if (k <= 0.002) return
  ctx.globalCompositeOperation = 'multiply'
  ctx.globalAlpha = 0.95 * k
  ctx.fillStyle = '#ff4a22'
  ctx.fillRect(0, 0, st.w, st.h)
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

/** Clarão que soma luz do centro para fora (nunca um branco opaco na tela toda). */
function flash(ctx: CanvasRenderingContext2D, st: VoidStage, art: VoidArt, a: number): void {
  if (a <= 0.002) return
  ctx.globalCompositeOperation = 'lighter'
  bloom(ctx, art.hot, st.cx, st.ny, st.reach * 1.3, 0.8 * a)
  bloom(ctx, art.white, st.cx, st.ny, st.reach * 0.8, a)
  bloom(ctx, art.white, st.cx, st.ny, st.reach * 0.35, a)
  ctx.globalCompositeOperation = 'source-over'
}

export function voidScene(s: SceneInput, r: () => number, c0: CanvasRenderingContext2D): Scene {
  const st = voidStage(s)
  const counts = voidCounts(s.budget)
  const art: VoidArt = makeVoidArt(st, r, c0)
  const sky = makeSky(st, art, c0)
  const grid = makeGrid(st, c0)
  const bodies = makeBodies(st, r)
  const num = makeVoidNumber(st, s.level, counts.motes, r)
  const motes = makeMotes(st, counts.motes, num.outline, r)
  const tunnel = makeTunnel(st, r, c0)
  const quasar = makeQuasar(r)
  const ejecta = makeEjecta(st, bodies, counts.debris, counts.sparks, r)
  const glints = makeGlints(st, counts.glints, r)
  const streams = makeStreams(r)
  const after = makeAfterglow(st, r)
  const bend: Bend = { pull: 0, lens: 0, drift: 0 }
  const warp: Warp = { depth: 0, twist: 0, waves: 0, t: 0 }
  const look: HoleLook = { size: 0, spin: 0, disk: 0, ring: 0, jets: 0, jetLen: 0 }

  const bendBefore = (t: number, out: Bend): void => {
    out.pull = pullAt(t)
    out.lens = formAt(t)
    out.drift = t * 0.00004
  }
  const bendAfter = (t: number, out: Bend): void => {
    out.pull = 0
    out.lens = 0.5 * rebornHoleAt(t)
    out.drift = t * 0.00004
  }

  const drawOutside = (ctx: CanvasRenderingContext2D, t: number): void => {
    ctx.save()
    fallCamera(ctx, st, t)
    drawSky(ctx, st, sky, t, 1, bendBefore, bend)
    const form = formAt(t)
    const fall = fallAt(t)
    warp.depth = 4.2 * form + 5 * fall
    warp.twist = 2.4 * form + 4 * fall
    warp.waves = 0
    warp.t = t
    drawGrid(ctx, st, grid, warp, 0.1 + 0.22 * form + 0.2 * fall)
    // O ponto para onde tudo escorre, antes de virar buraco.
    ctx.globalCompositeOperation = 'lighter'
    bloom(ctx, art.pale, st.cx, st.ny, st.rs * 0.9, 0.9 * prog(t, 350, 750) * (1 - form))
    ctx.globalCompositeOperation = 'source-over'
    look.size = form
    look.spin = t * 0.0028
    // Na queda a luz do disco e do anel baixa um pouco (senão estoura num borrão).
    const dim = 1 - 0.55 * fall
    look.disk = diskAt(t) * dim
    look.ring = prog(t, RING_FROM, RING_FROM + 400) * dim
    look.jets = jetsAt(t)
    look.jetLen = jetsAt(t)
    drawHoleBack(ctx, st, art, look)
    drawThreads(ctx, st, bodies, t, 1)
    drawInflow(ctx, st, motes, t, 1)
    const fallK = easeIn(fall)
    drawWallStreaks(ctx, st, tunnel, st.cx, st.ny, fallK * 9, fallK * 2, Math.min(1, fallK * 2))
    // Fios do disco girando: textura no disco e, na queda, passando pela câmera.
    drawStreams(ctx, st, streams, form, t * 0.004 + fallK * 6, 0, 0.45 * look.disk + 0.9 * fall)
    drawHoleFront(ctx, st, art, look, t)
    drawBodies(ctx, bodies, t, look.disk)
    ctx.restore()
    redshift(ctx, st, t)
    drawCrtBand(ctx, st, t, crtAt(t))
  }

  /** O buraco de trás do número: volta, gira cada vez mais rápido e colapsa em espiral. */
  const drawReborn = (ctx: CanvasRenderingContext2D, t: number): void => {
    const hole = rebornHoleAt(t)
    const collapse = prog(t, COLLAPSE_FROM, QUASAR_MS)
    look.size = 0.9 * hole
    look.spin = t * 0.006 + 9 * collapse * collapse
    look.disk = Math.min(1, hole * 1.5)
    look.ring = hole
    look.jets = 0
    drawHoleBack(ctx, st, art, look)
    const sa = window4(t, WHITE_HOLE_MS + 250, COLLAPSE_FROM, QUASAR_MS - 60, QUASAR_MS)
    drawStreams(
      ctx,
      st,
      streams,
      0.9 * (1 - 0.6 * collapse),
      (t - WHITE_HOLE_MS) * 0.01 + 10 * collapse ** 2,
      collapse,
      sa
    )
    drawHoleFront(ctx, st, art, look, t)
  }

  const drawAfter = (ctx: CanvasRenderingContext2D, t: number, fade: number): void => {
    drawSky(ctx, st, sky, t, fade, bendAfter, bend)
    const hole = rebornHoleAt(t)
    // O buraco branco levanta a malha num morro (o contrário do funil) que desce de volta.
    warp.depth = 2.2 * hole - 3.2 * bulgeAt(t)
    warp.twist = 1.6 * hole
    warp.waves = 2.6
    warp.t = t
    drawGrid(ctx, st, grid, warp, (0.22 + 0.2 * hole + 0.5 * snapAt(t) + 0.3 * bulgeAt(t)) * fade)
    drawWhiteHole(ctx, st, art, tunnel, streams, t)
    drawReborn(ctx, t)
    drawDebris(ctx, st, ejecta, t, fade)
    drawAfterglow(ctx, st, after, t, fade)
    drawBeam(ctx, st, art, t, fade)
    drawSnap(ctx, st, quasar, t, fade)
    drawSparks(ctx, st, ejecta, t, fade)
    // O clarão do quasar fica atrás do número: a obsidiana vira silhueta contra a luz.
    flash(ctx, st, art, quasarFlashAt(t))
    drawVoidNumber(ctx, st, art, num, t, fade)
    drawBirthSparks(ctx, st, num.outline, t)
    drawRebirth(ctx, st, motes, t, fade)
    drawGlints(ctx, glints, t, fade)
  }

  return {
    particles: motes.n + ejecta.ang.length + ejecta.sv.length + glints.length / 4,
    draw: (ctx, t) => {
      const fade = fadeAt(t, s.durationMs)
      if (fade <= 0) return
      ctx.fillStyle = art.space
      ctx.fillRect(0, 0, st.w, st.h)
      const amp = shakeAt(t) * 16 * st.unit
      ctx.save()
      ctx.translate(amp * Math.sin(t * 0.13), amp * Math.cos(t * 0.17))
      if (t < VOID_IMPACT_MS) drawOutside(ctx, t)
      else if (t < TUNNEL_FROM) drawSilence(ctx, st, t)
      else if (t < WHITE_HOLE_MS) drawTunnel(ctx, st, art, tunnel, motes, t)
      else drawAfter(ctx, t, 1)
      ctx.restore()
      flash(ctx, st, art, whiteAt(t))
      if (fade < 1) {
        ctx.globalCompositeOperation = 'destination-out'
        ctx.globalAlpha = 1 - fade
        ctx.fillStyle = '#000000'
        ctx.fillRect(0, 0, st.w, st.h)
      }
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
    }
  }
}
