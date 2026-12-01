import { drawGlow } from './sceneKit'
import { stamp, type Sprite } from './sceneSprite'
import { drawSoft } from './emberGlow'
import { FALLS, makeForgeArt, makeForgeGeo, traceFall, traceOpening, type ForgeGeo } from './emberForgeArt'
import type { EmberStage } from './emberStage'
import type { EmberTex } from './emberTextures'
import { coolAt, EMBER_IMPACT_MS } from './emberTimeline'

/**
 * A forja atrás do papel queimado é o bucho do vulcão: paredes de rocha
 * acesas por baixo (o ar treme: o fundo é copiado em faixas que ondulam),
 * cascatas de lava com a textura correndo e respingando no lago de metal
 * derretido, correntes balançando na frente (paralaxe) e, lá em cima, a
 * boca da cratera aberta para o céu, onde cai a chuva de meteoros.
 */

const STRIPS = 18
const SPLASH = 3

export interface Forge {
  /** Escurece o lago longe (na margem) e nas bordas. */
  shade: CanvasGradient
  back: Sprite
  chains: Sprite
  geo: ForgeGeo
  tex: EmberTex
  /** Meteoros: início, período, x de partida (fração), comprimento. */
  mAt: Float32Array
  mPer: Float32Array
  mX: Float32Array
  mLen: Float32Array
}

export function makeForge(st: EmberStage, n: number, r: () => number, tex: EmberTex, c0: CanvasRenderingContext2D): Forge {
  const geo = makeForgeGeo(st, r)
  const shade = c0.createLinearGradient(0, geo.lakeY, 0, st.h)
  shade.addColorStop(0, 'rgba(24,6,3,.85)')
  shade.addColorStop(0.25, 'rgba(30,8,4,.45)')
  shade.addColorStop(1, 'rgba(20,4,2,.2)')
  const f: Forge = {
    shade,
    ...makeForgeArt(st, geo, tex, r),
    geo,
    tex,
    mAt: new Float32Array(n),
    mPer: new Float32Array(n),
    mX: new Float32Array(n),
    mLen: new Float32Array(n)
  }
  for (let i = 0; i < n; i++) {
    f.mAt[i] = EMBER_IMPACT_MS + r() * 600
    f.mPer[i] = 650 + r() * 550
    f.mX[i] = r()
    f.mLen[i] = (70 + r() * 130) * st.unit
  }
  return f
}

/** Fundo copiado em faixas que ondulam (o ar tremendo de calor). */
function heatHaze(ctx: CanvasRenderingContext2D, st: EmberStage, sp: Sprite, t: number, k: number): void {
  if (!sp.canvas) {
    stamp(ctx, sp, 0, 0, 0, 1, k)
    return
  }
  const sh = sp.canvas.height / STRIPS
  const dh = st.h / STRIPS
  ctx.globalAlpha = k
  for (let i = 0; i < STRIPS; i++) {
    const dx = Math.sin(i * 0.9 + t * 0.012) * 4 * st.unit * (0.3 + i / STRIPS)
    ctx.drawImage(sp.canvas, 0, i * sh, sp.canvas.width, sh, dx - 6, i * dh, st.w + 12, dh + 1)
  }
}

/** Cascatas: a textura de lava descendo dentro da fita, respingos no pé. */
function falls(ctx: CanvasRenderingContext2D, st: EmberStage, f: Forge, t: number, k: number): void {
  const flow = (t * 0.25 * st.unit) % 256
  ctx.save()
  ctx.translate(0, flow)
  ctx.globalAlpha = k
  ctx.fillStyle = f.tex.lava ?? '#ea580c'
  for (let i = 0; i < FALLS; i++) {
    traceFall(ctx, f.geo.falls[i], f.geo.fallW[i], flow)
    ctx.fill()
  }
  ctx.restore()
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < FALLS; i++) {
    const pts = f.geo.falls[i]
    const x = pts[pts.length - 2]
    for (let j = 0; j < SPLASH; j++) {
      const ph = ((t * 0.0016 + j / SPLASH + i * 0.37) % 1)
      const s = f.geo.fallW[i] * (0.02 + 0.03 * ph)
      stamp(ctx, f.tex.flameWarm, x + (j - 1) * f.geo.fallW[i] * 1.6 * ph, f.geo.lakeY - ph * f.geo.fallW[i] * 3, ph * 4, s, k * (1 - ph))
    }
  }
  ctx.globalCompositeOperation = 'source-over'
}

function drawMeteors(ctx: CanvasRenderingContext2D, st: EmberStage, f: Forge, t: number, k: number): void {
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'
  const span = st.w * 0.8
  for (let i = 0; i < f.mAt.length; i++) {
    const lt = t - f.mAt[i]
    if (lt < 0) continue
    const ph = (lt % f.mPer[i]) / f.mPer[i]
    const x = st.cx - span * 0.2 + span * (f.mX[i] - 0.5) - ph * st.w * 0.3
    const y = -10 + ph * st.h * 0.3
    const a = k * Math.sin(ph * Math.PI)
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + f.mLen[i] * 0.8, y - f.mLen[i] * 0.6)
    ctx.strokeStyle = i % 3 === 0 ? '#a78bfa' : '#f97316'
    ctx.globalAlpha = 0.5 * a
    ctx.lineWidth = 5 * st.unit
    ctx.stroke()
    ctx.strokeStyle = '#fef3c7'
    ctx.globalAlpha = a
    ctx.lineWidth = 1.4 * st.unit
    ctx.stroke()
    stamp(ctx, f.tex.flameHot, x, y, t * 0.01, 0.16 * st.unit, a)
    drawGlow(ctx, '#fde68a', x, y, 14 * st.unit, a)
  }
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

/** O lago de metal derretido: textura achatada em perspectiva, escurecendo longe, e o reflexo do número. */
function lake(ctx: CanvasRenderingContext2D, st: EmberStage, f: Forge, t: number, k: number): void {
  const y0 = f.geo.lakeY
  const flow = (t * 0.02 * st.unit) % 256
  ctx.globalAlpha = k
  ctx.fillStyle = '#2a0904'
  ctx.fillRect(0, y0, st.w, st.h - y0)
  ctx.save()
  ctx.translate(flow, y0)
  ctx.scale(2.2, 0.8)
  ctx.globalAlpha = 0.75 * k
  ctx.fillStyle = f.tex.lava ?? '#ea580c'
  ctx.fillRect(-flow / 2.2, 0, st.w / 2.2, (st.h - y0) / 0.8)
  ctx.restore()
  ctx.globalCompositeOperation = 'multiply'
  ctx.globalAlpha = 0.85 * k
  ctx.fillStyle = '#f97316'
  ctx.fillRect(0, y0, st.w, st.h - y0)
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = k
  ctx.fillStyle = f.shade
  ctx.fillRect(0, y0, st.w, st.h - y0)
  ctx.globalCompositeOperation = 'lighter'
  const heat = 1 - 0.6 * coolAt(t)
  drawSoft(ctx, '#fbbf24', st.cx, y0 + (st.h - y0) * 0.3, st.fontPx * 1.2, 0.8 * heat * k, 0.25)
  drawSoft(ctx, '#ea580c', st.cx, y0, st.w * 0.6, 0.45 * k, 0.1)
  // Reflexos correndo na superfície.
  for (let i = 0; i < 5; i++) {
    const x = ((i * 0.23 + t * 0.00004 * (i + 1)) % 1) * st.w
    drawSoft(ctx, '#fde68a', x, y0 + (st.h - y0) * (0.15 + 0.15 * i), st.w * 0.12, 0.35 * k, 0.06)
  }
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

/** Fundo, meteoros na boca da cratera, cascatas, lago e correntes balançando. */
export function drawForgeBack(ctx: CanvasRenderingContext2D, st: EmberStage, f: Forge, t: number, k: number): void {
  heatHaze(ctx, st, f.back, t, k)
  ctx.save()
  traceOpening(ctx, f.geo.open)
  ctx.clip()
  drawMeteors(ctx, st, f, t, k)
  ctx.restore()
  falls(ctx, st, f, t, k)
  lake(ctx, st, f, t, k)
  stamp(ctx, f.chains, Math.sin(t * 0.0013) * 6 * st.unit, 0, Math.sin(t * 0.0011) * 0.004, 1, k)
  ctx.globalAlpha = 1
}
