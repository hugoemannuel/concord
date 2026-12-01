import type { GenesisArt } from './genesisArt'
import type { Tex } from './genesisNoise'
import { drawShell } from './genesisShell'
import type { GenesisStage } from './genesisStage'
import {
  BANG_MS,
  DIVE_TO,
  ECLIPSE_FROM,
  FLASH_MS,
  flashOf,
  flightAt,
  FRONT_TO,
  frontAt,
  IMPLODE_FROM,
  TOTALITY_MS,
  voidGlow,
  voidSize
} from './genesisTimeline'
import { clamp01, drawGlow, easeOut, prog, sparkle, window4 } from './sceneKit'
import { STAR_TILE } from './genesisArt'

/**
 * O nada, o Big Bang e o universo de fundo do marco 90: o ponto que pulsa, a
 * frente de luz que revela as nebulosas, a matéria voando, e a câmera que
 * passeia pelas camadas (nebulosa, estrelas em paralaxe, filamentos, poeira).
 */

export interface Cam {
  zoom: number
  rot: number
  /** Força de cada camada. */
  deep: number
  fil: number
  dust: number
  stars: number
  /** Mergulho: as estrelas de perto abrem mais rápido que o resto. */
  warp: number
}

/** Antes do céu: a explosão abre (zoom 0,7 → 1) e a câmera avança e gira no voo. */
export function camBirth(t: number, cam: Cam): Cam {
  const open = easeOut(prog(t, BANG_MS, FRONT_TO + 200))
  const fly = flightAt(t)
  cam.zoom = 0.8 + 0.2 * open + 0.5 * fly
  cam.rot = 0.5 * fly - 0.12 * (1 - open)
  cam.deep = 0.9 + 0.25 * window4(t, BANG_MS, 800, 1100, 1700)
  cam.fil = 1
  cam.dust = 0.55 + 0.35 * fly
  cam.stars = 0.8
  cam.warp = fly * fly
  return cam
}

/** No céu: quase parada, mais escura (as constelações precisam de contraste). */
export function camSky(t: number, cam: Cam): Cam {
  const drift = prog(t, DIVE_TO - 200, 6400)
  const eclipse = window4(t, ECLIPSE_FROM, TOTALITY_MS - 200, TOTALITY_MS + 250, 4400)
  const blaze = window4(t, FLASH_MS - 40, FLASH_MS, FLASH_MS + 120, FLASH_MS + 700)
  cam.zoom = 1.08 + 0.1 * drift
  cam.rot = Math.PI + 0.05 + 0.08 * drift
  cam.deep = 0.72 - 0.4 * eclipse + 0.2 * blaze
  cam.fil = 0.85 - 0.5 * eclipse + 0.15 * blaze
  cam.dust = 0.7
  cam.stars = 1 - 0.3 * eclipse
  cam.warp = 0
  return cam
}

function drawTex(
  ctx: CanvasRenderingContext2D,
  st: GenesisStage,
  tex: Tex | null,
  cover: number,
  alpha: number
): void {
  if (!tex || alpha <= 0.002) return
  const w = st.w * cover
  const h = st.h * cover
  ctx.globalAlpha = clamp01(alpha)
  ctx.drawImage(tex.canvas, -w / 2, -h / 2, w, h)
}

/** Uma camada de estrelas repetida, com a sua profundidade (paralaxe no zoom). */
function drawStars(
  ctx: CanvasRenderingContext2D,
  st: GenesisStage,
  pattern: CanvasPattern | null,
  zoom: number,
  alpha: number,
  shift: number
): void {
  if (!pattern || alpha <= 0.002) return
  ctx.save()
  ctx.scale(zoom, zoom)
  ctx.translate(shift, shift * 0.6)
  ctx.globalAlpha = clamp01(alpha)
  ctx.fillStyle = pattern
  const half = (st.reach * 1.2) / zoom + STAR_TILE
  ctx.fillRect(-half - shift, -half - shift, half * 2, half * 2)
  ctx.restore()
}

/** O universo inteiro de fundo (opaco), no enquadramento da câmera. */
export function drawUniverse(
  ctx: CanvasRenderingContext2D,
  st: GenesisStage,
  art: GenesisArt,
  t: number,
  cam: Cam,
  alpha: number
): void {
  ctx.save()
  ctx.translate(st.cx, st.ny)
  ctx.rotate(cam.rot)
  ctx.save()
  ctx.scale(cam.zoom, cam.zoom)
  drawTex(ctx, st, art.deep, art.cover, cam.deep * alpha)
  ctx.restore()
  const z = cam.zoom
  drawStars(ctx, st, art.stars[0], 0.8 + 0.25 * z, cam.stars * alpha, t * 0.004)
  drawStars(ctx, st, art.stars[1], 0.5 + 0.7 * z + 0.9 * cam.warp, cam.stars * alpha, t * 0.008)
  ctx.globalCompositeOperation = 'lighter'
  ctx.save()
  ctx.scale(z * 1.12, z * 1.12)
  drawTex(ctx, st, art.fil, art.cover, cam.fil * alpha)
  ctx.restore()
  ctx.globalCompositeOperation = 'source-over'
  drawStars(ctx, st, art.stars[2], 0.2 + 1.2 * z + 2.2 * cam.warp, cam.stars * alpha, t * 0.014)
  ctx.save()
  ctx.scale(z * 1.3, z * 1.3)
  ctx.rotate(0.4)
  drawTex(ctx, st, art.dust, art.cover, cam.dust * alpha)
  ctx.restore()
  ctx.restore()
  ctx.globalAlpha = 1
}

/** Granulado por cima do universo (some no nada, que é preto absoluto). */
export function drawGrain(
  ctx: CanvasRenderingContext2D,
  st: GenesisStage,
  art: GenesisArt,
  t: number,
  fade: number
): void {
  if (!art.grain || t < BANG_MS) return
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = fade
  ctx.fillStyle = art.grain
  // O granulado pula de lugar a cada quadro (como filme), sem alocar.
  const k = Math.floor(t / 33) % 7
  ctx.save()
  ctx.translate(k * 37, k * 53)
  ctx.fillRect(-k * 37, -k * 53, st.w, st.h)
  ctx.restore()
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

/** O nada: preto absoluto e o ponto dourado pulsando, que implode. */
export function drawVoid(ctx: CanvasRenderingContext2D, st: GenesisStage, t: number): void {
  const k = voidGlow(t)
  const size = voidSize(t)
  if (k <= 0) return
  const u = st.unit
  ctx.globalCompositeOperation = 'lighter'
  drawGlow(ctx, '#db2777', st.cx, st.ny, (60 + 120 * k) * u * size, 0.18 * k)
  drawGlow(ctx, '#fde68a', st.cx, st.ny, (14 + 34 * k) * u * size, 0.9)
  // Reflexo de lente: um fio horizontal achatado.
  ctx.save()
  ctx.translate(st.cx, st.ny)
  ctx.scale(1, 0.05)
  drawGlow(ctx, '#fff1c4', 0, 0, (90 + 220 * k) * u * size, 0.5 * Math.min(1, k))
  ctx.restore()
  sparkle(ctx, st.cx, st.ny, (8 + 16 * k) * u * size, '#ffffff', Math.min(1, k), t * 0.002)
  // A implosão: um brilho branco que encolhe até o ponto.
  const pinch = prog(t, IMPLODE_FROM, BANG_MS)
  if (pinch > 0) drawGlow(ctx, '#ffffff', st.cx, st.ny, (1 - pinch) * 70 * u + 4, pinch)
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

/** A frente da explosão: a casca dourada com franja rosa e violeta, e o miolo quente. */
export function drawBang(
  ctx: CanvasRenderingContext2D,
  st: GenesisStage,
  shells: (Tex | null)[],
  t: number
): void {
  const p = frontAt(t)
  if (p <= 0 || t > FRONT_TO + 500) return
  const rad = p * st.reach * 1.15
  const a = 1 - prog(t, FRONT_TO - 250, FRONT_TO + 400)
  ctx.globalCompositeOperation = 'lighter'
  drawGlow(
    ctx,
    '#fff7d6',
    st.cx,
    st.ny,
    st.reach * (0.25 + 0.6 * p),
    0.9 * (1 - prog(t, BANG_MS, 1150))
  )
  drawShell(ctx, shells[2], st.cx, st.ny, rad * 0.9, 1.1 + t * 0.0004, 0.55 * a)
  drawShell(ctx, shells[1], st.cx, st.ny, rad * 1.04, -0.6 - t * 0.0003, 0.7 * a)
  drawShell(ctx, shells[0], st.cx, st.ny, rad, 0.3 + t * 0.0002, a)
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

/** O que está dentro da frente aparece; fora, ainda é o nada. */
export function clipFront(ctx: CanvasRenderingContext2D, st: GenesisStage, t: number): boolean {
  if (t >= FRONT_TO) return false
  ctx.save()
  ctx.beginPath()
  ctx.arc(st.cx, st.ny, Math.max(1, frontAt(t) * st.reach * 1.12), 0, Math.PI * 2)
  ctx.clip()
  return true
}

/** Clarões de impacto por cima de tudo (Big Bang e o clarão geral das supernovas). */
export function drawFlashes(ctx: CanvasRenderingContext2D, st: GenesisStage, t: number): void {
  const bang = flashOf(t, BANG_MS, 150) ** 1.5
  const nova = flashOf(t, FLASH_MS, 220) ** 2
  const total = Math.min(1, bang + nova)
  if (total <= 0.002) return
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = total
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(-40, -40, st.w + 80, st.h + 80)
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

export interface Sparks {
  a: Float32Array
  speed: Float32Array
  len: Float32Array
  hue: Uint8Array
}

/** A matéria do Big Bang: cai para o ponto antes e voa para fora depois. */
export function makeSparks(n: number, r: () => number): Sparks {
  const s = {
    a: new Float32Array(n),
    speed: new Float32Array(n),
    len: new Float32Array(n),
    hue: new Uint8Array(n)
  }
  for (let i = 0; i < n; i++) {
    s.a[i] = r() * Math.PI * 2
    s.speed[i] = 0.35 + r() ** 1.5 * 0.9
    s.len[i] = 0.04 + r() * 0.12
    s.hue[i] = Math.floor(r() * 3)
  }
  return s
}

const SPARK_COLORS = ['#fde68a', '#f472b6', '#c4b5fd'] as const

export function drawSparks(
  ctx: CanvasRenderingContext2D,
  st: GenesisStage,
  sp: Sparks,
  t: number
): void {
  const fall = prog(t, 380, BANG_MS)
  const fly = prog(t, BANG_MS, 1500)
  if (fall <= 0 || fly >= 1) return
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'
  for (let i = 0; i < sp.a.length; i++) {
    const dirX = Math.cos(sp.a[i])
    const dirY = Math.sin(sp.a[i])
    let d0: number
    let d1: number
    if (t < BANG_MS) {
      d1 = (1 - easeOut(fall)) * st.min * 0.45 * sp.speed[i]
      d0 = d1 + st.min * 0.08 * fall
    } else {
      d1 = easeOut(fly) ** 0.7 * st.reach * 1.2 * sp.speed[i]
      d0 = d1 - st.reach * sp.len[i] * (1 - fly * 0.6)
    }
    ctx.globalAlpha = t < BANG_MS ? fall * 0.8 : 1 - fly
    ctx.strokeStyle = SPARK_COLORS[sp.hue[i]]
    ctx.lineWidth = (1.2 + sp.speed[i] * 2.2) * st.unit
    ctx.beginPath()
    ctx.moveTo(st.cx + dirX * d0, st.ny + dirY * d0)
    ctx.lineTo(st.cx + dirX * d1, st.ny + dirY * d1)
    ctx.stroke()
  }
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}
