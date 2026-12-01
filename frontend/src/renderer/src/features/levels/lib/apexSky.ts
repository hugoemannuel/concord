import { HUE_ORDER, SPECTRUM, TONES } from './apexPalette'
import { glowAt, makePiece, type Piece } from './apexPaint'
import { bakeRows, schedule, type ApexBakery } from './apexBake'
import { drawShell } from './apexShell'
import type { ApexStage } from './apexStage'
import { AURORA_FROM, CORONATION_MS, fadeAt, FIREWORKS_FROM, FIREWORKS_TO, flashOf } from './apexTimeline'
import { makeNoise, makeTex, ridged, smooth, type Tex } from './genesisNoise'
import { drawGlow, easeOut, prog, rng } from './sceneKit'

/**
 * O céu da coroação: a supernova de arco-íris (clarão branco e nove cascas
 * nas cores dos marcos), a aurora em cortinas com o arco-íris em ordem e os
 * fogos de artifício nas nove cores, cada um com o foguete subindo, a
 * explosão em leque que cai e cintila, e purpurina caindo (as partículas).
 */

const AW = 480
const AH = 200
const STRIPS = 40
const BURST = 100

const rgb = (hex: string): number[] => {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Aurora: por coluna (na montagem) a força, a barra e a cor; as linhas vão para o forno. */
function bakeAurora(bakery: ApexBakery, tex: Tex, seed: number): void {
  const n = makeNoise(rng(seed))
  const cols = SPECTRUM.map(rgb)
  const power = new Float32Array(AW)
  const edge = new Float32Array(AW)
  const color = new Float32Array(AW * 3)
  for (let x = 0; x < AW; x++) {
    const u = x / AW
    power[x] = (0.2 + 0.8 * ridged(n, u * 5, 2.2, 3)) * (0.65 + 0.35 * n(u * 44, 3.1))
    edge[x] = AH * (0.7 + 0.18 * Math.sin(u * Math.PI * 3 + 1) * n(u * 4, 6))
    const f = u * (cols.length - 1)
    const a = cols[Math.floor(f)]
    const b = cols[Math.min(cols.length - 1, Math.floor(f) + 1)]
    const k = f - Math.floor(f)
    for (let c = 0; c < 3; c++) color[x * 3 + c] = a[c] + (b[c] - a[c]) * k
  }
  bakeRows(bakery, AURORA_FROM - 300, tex, 25, (y, d) => {
    for (let x = 0; x < AW; x++) {
      const above = edge[x] - y
      const v = above >= 0 ? Math.exp(-above / (AH * 0.3)) : Math.exp(above / (AH * 0.04))
      const white = (1 - smooth(0, 0.2, Math.max(0, above) / AH)) * 0.4
      const i = (y * AW + x) * 4
      d[i] = color[x * 3] + (255 - color[x * 3]) * white
      d[i + 1] = color[x * 3 + 1] + (255 - color[x * 3 + 1]) * white
      d[i + 2] = color[x * 3 + 2]
      d[i + 3] = Math.min(255, power[x] * v * 290)
    }
  })
}

function paintBurst(g: CanvasRenderingContext2D, color: string, light: string, seed: number): void {
  const r = rng(seed)
  g.globalCompositeOperation = 'lighter'
  g.lineCap = 'round'
  for (let i = 0; i < 70; i++) {
    const a = (i / 70) * Math.PI * 2 + (r() - 0.5) * 0.12
    const len = BURST * (0.55 + 0.45 * r())
    const droop = len * 0.18
    const x = Math.cos(a) * len
    const y = Math.sin(a) * len + droop
    g.strokeStyle = i % 4 ? color : light
    g.globalAlpha = 0.25 + 0.35 * r()
    g.lineWidth = 0.8 + r() * 1.4
    g.beginPath()
    g.moveTo(Math.cos(a) * len * 0.12, Math.sin(a) * len * 0.12)
    g.quadraticCurveTo(Math.cos(a) * len * 0.7, Math.sin(a) * len * 0.7, x, y)
    g.stroke()
    drawGlow(g, i % 3 ? color : '#ffffff', x, y, 4 + 5 * r(), 0.9)
  }
  drawGlow(g, light, 0, 0, BURST * 0.35, 0.5)
}

export interface Sky {
  aurora: Tex | null
  bursts: Piece[]
  /** Fogos: [instante, x, y, raio, cor] por fogo. */
  shows: Float32Array
  /** Purpurina: [fogo, ângulo, velocidade] por partícula. */
  glitter: Float32Array
}

export function makeSky(st: ApexStage, bakery: ApexBakery, r: () => number, sparks: number): Sky {
  const aurora = makeTex(AW, AH)
  const aSeed = Math.floor(r() * 1e9)
  if (aurora) bakeAurora(bakery, aurora, aSeed)
  const bursts = TONES.map((tone, i) => {
    const p = makePiece(BURST * 2.6, BURST * 2.6, 220)
    const seed = Math.floor(r() * 1e9)
    const tex = p.tex
    if (tex) {
      schedule(bakery, FIREWORKS_FROM, () => {
        tex.g.setTransform(p.res, 0, 0, p.res, tex.w / 2, tex.h / 2)
        paintBurst(tex.g, tone.color, tone.light, seed + i)
        tex.g.setTransform(1, 0, 0, 1, 0, 0)
      })
    }
    return p
  })
  const N = 12
  const shows = new Float32Array(N * 5)
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1)
    const side = i % 2 ? 1 : -1
    shows[i * 5] = FIREWORKS_FROM + (FIREWORKS_TO - FIREWORKS_FROM - 1300) * u ** 0.9
    // Nas laterais e no alto: o meio fica para a coroa e a palavra.
    const tall = st.h > st.w * 1.3
    shows[i * 5 + 1] = st.cx + side * st.w * (tall ? 0.1 + 0.3 * r() : 0.24 + 0.22 * r())
    shows[i * 5 + 2] = st.h * (i % 3 === 2 ? 0.6 + 0.25 * r() : 0.07 + 0.3 * r())
    shows[i * 5 + 3] = st.min * (0.15 + 0.12 * r())
    shows[i * 5 + 4] = HUE_ORDER[i % HUE_ORDER.length]
  }
  const glitter = new Float32Array(sparks * 3)
  for (let i = 0; i < sparks; i++) {
    glitter[i * 3] = i % N
    glitter[i * 3 + 1] = r() * Math.PI * 2
    glitter[i * 3 + 2] = 0.3 + r() * 0.7
  }
  return { aurora, bursts, shows, glitter }
}

export function drawAurora(ctx: CanvasRenderingContext2D, st: ApexStage, sky: Sky, t: number): void {
  const on = easeOut(prog(t, AURORA_FROM, AURORA_FROM + 700)) * fadeAt(t)
  if (on <= 0 || !sky.aurora) return
  const sw = AW / STRIPS
  const dw = st.w / STRIPS
  const dh = st.h * 0.55
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = Math.min(1, on * 1.3)
  for (let k = 0; k < STRIPS; k++) {
    const y = -dh * 0.1 + Math.sin(t * 0.0021 + k * 0.22) * st.h * 0.03 - (1 - on) * dh * 0.3
    ctx.drawImage(sky.aurora.canvas, k * sw, 0, sw, AH, k * dw, y, dw, dh)
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

/** Fogos e purpurina. */
export function drawFireworks(ctx: CanvasRenderingContext2D, st: ApexStage, sky: Sky, glows: Piece[], t: number): void {
  if (t < FIREWORKS_FROM - 300) return
  const fade = fadeAt(t)
  const s = sky.shows
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < s.length; i += 5) {
    const lt = t - s[i]
    const x = s[i + 1]
    const y = s[i + 2]
    const tone = s[i + 4]
    if (lt < -280 || lt > 1700) continue
    if (lt < 0) {
      const u = easeOut(1 + lt / 280)
      drawGlow(ctx, TONES[tone].light, x, st.h + 10 + (y - st.h - 10) * u, st.min * 0.012, fade)
      continue
    }
    const u = easeOut(prog(lt, 0, 650))
    const p = sky.bursts[tone]
    const R = s[i + 3] * u
    const alpha = (1 - prog(lt, 350, 1700)) * fade * (lt > 800 ? 0.65 + 0.35 * Math.sin(lt * 0.05 + i) : 1)
    glowAt(ctx, glows[tone], x, y, s[i + 3] * 0.9, flashOf(lt, 0, 320) * 0.9 * fade)
    if (p.tex && R > 1) {
      ctx.globalAlpha = Math.max(0, alpha)
      const k = (R / BURST) * 1.3
      ctx.drawImage(p.tex.canvas, x - BURST * k, y - BURST * k + (lt / 1000) ** 2 * 0.1 * st.h, BURST * 2 * k, BURST * 2 * k)
    }
  }
  const g = sky.glitter
  for (let i = 0; i < g.length; i += 3) {
    const show = g[i] * 5
    const lt = t - s[show]
    if (lt < 0 || lt > 1800) continue
    const d = s[show + 3] * g[i + 2] * easeOut(prog(lt, 0, 900))
    const gx = s[show + 1] + Math.cos(g[i + 1]) * d
    const gy = s[show + 2] + Math.sin(g[i + 1]) * d + (lt / 1000) ** 2 * 0.25 * st.h
    const tw = 0.5 + 0.5 * Math.sin(lt * 0.04 + i)
    drawGlow(ctx, i % 2 ? '#ffffff' : TONES[s[show + 4]].light, gx, gy, st.min * 0.008, tw * (1 - lt / 1800) * fade)
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

/** A supernova de arco-íris no instante da coroação. */
export function drawNova(ctx: CanvasRenderingContext2D, st: ApexStage, rims: Piece[], glows: Piece[], white: Piece, t: number): void {
  const lt = t - CORONATION_MS
  if (lt < 0 || lt > 2400) return
  ctx.globalCompositeOperation = 'lighter'
  for (let k = 0; k < 8; k++) {
    const tone = HUE_ORDER[k]
    const p = prog(lt, k * 30, 620 + k * 50)
    if (p <= 0 || p >= 1) continue
    const rad = st.reach * (0.06 + 1.5 * easeOut(p)) * (0.45 + 0.1 * k)
    drawShell(ctx, rims[tone], st.cx, st.cy, rad, k * 0.8 + lt * 0.0005, (1 - p) ** 1.6 * 0.7)
  }
  const haze = Math.min(prog(lt, 0, 200), 1 - prog(lt, 600, 1800))
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + lt * 0.0004
    const d = st.min * 0.28
    glowAt(ctx, glows[HUE_ORDER[k]], st.cx + Math.cos(a) * d, st.cy + Math.sin(a) * d * 0.6, st.min * 0.5, haze * 0.22)
  }
  glowAt(ctx, white, st.cx, st.cy, st.reach * (0.3 + 0.4 * prog(lt, 0, 300)), flashOf(lt, 0, 450))
  ctx.globalCompositeOperation = 'source-over'
}

/** O clarão branco da coroação, por cima de tudo. */
export function drawNovaFlash(ctx: CanvasRenderingContext2D, st: ApexStage, t: number): void {
  const f = flashOf(t, CORONATION_MS, 110)
  if (f <= 0) return
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = f
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, st.w, st.h)
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}
