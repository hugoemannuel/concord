import { paintCrystal, TONES } from './geodeCrystal'
import { drawCrystalNumber, type GeodeNumber } from './geodeNumber'
import type { GeodeStage } from './geodeStage'
import {
  DETONATE_AT,
  FREEZE_TO,
  freezeAt,
  REFORM_AT,
  shardClock,
  SONG_FROM,
  SWEEP_FROM,
  SWEEP_TO
} from './geodeTimeline'
import { drawGlow, easeOut, easeOutBack, prog, sparkle } from './sceneKit'
import { makeSprite, stamp, type Sprite } from './sceneSprite'

/**
 * Ato 6 do marco 50 (e o que liga os atos 5 e 6): o número de cristal que se
 * fecha no segundo impacto, a coroa de cristais flutuando em cima, a poeira
 * de cristal (as faíscas da detonação, que congelam no ar e depois caem
 * brilhando), a varrida prismática e os cristais "cantando" em arcos abertos.
 */

/** Coroa: ângulo (rad, 0 = para cima) e tamanho de cada cristal. */
const CROWN = [
  { a: -1.02, s: 0.55, d: 0.92 },
  { a: -0.56, s: 0.86, d: 1.05 },
  { a: -0.08, s: 1.12, d: 1.12 },
  { a: 0.38, s: 0.74, d: 1 },
  { a: 0.86, s: 0.62, d: 0.95 }
] as const
/** Arcos do canto: quando nascem, de qual cristal, o giro e a abertura. */
const SONG = 14
const SONG_LIFE = 1100
const SONG_COLORS = ['#c084fc', '#f0abfc', '#e0f2fe', '#a855f7', '#f472b6']

export interface Song {
  crown: Sprite[]
  /** Faíscas/poeira: x, y, vx, vy, deriva, fase. */
  dust: Float32Array
  /** Raio da coroa. */
  crownR: number
  /** Sombra atrás do número (ele lê sobre o brilho). */
  plate: CanvasGradient
}

/** Um tufo da coroa: o cristal do meio comprido e dois menores abertos. */
function crystalSprite(st: GeodeStage, pink: boolean, flip: number): Sprite {
  const len = st.fontPx * 0.36
  return makeSprite(-len * 0.6, -len * 1.05, len * 1.2, len * 1.12, 1.5, (g) => {
    paintCrystal(g, -len * 0.06 * flip, len * 0.02, -0.5 * flip, len * 0.55, len * 0.22, TONES[1], !pink)
    paintCrystal(g, len * 0.07 * flip, len * 0.02, 0.42 * flip, len * 0.42, len * 0.2, TONES[2], pink)
    paintCrystal(g, 0, 0, 0.05 * flip, len, len * 0.3, TONES[2], pink)
  })
}

export function makeSong(st: GeodeStage, n: number, r: () => number, c0: CanvasRenderingContext2D): Song {
  const dust = new Float32Array(n * 6)
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2
    const v = (0.6 + r() * 1.2) * st.unit
    dust[i * 6] = st.cx + (r() - 0.5) * st.fontPx
    dust[i * 6 + 1] = st.ny + (r() - 0.5) * st.fontPx * 0.8
    dust[i * 6 + 2] = Math.cos(a) * v
    dust[i * 6 + 3] = Math.sin(a) * v * 0.8
    dust[i * 6 + 4] = (0.02 + r() * 0.03) * st.unit
    dust[i * 6 + 5] = r() * Math.PI * 2
  }
  const plate = c0.createRadialGradient(st.cx, st.ny, st.fontPx * 0.2, st.cx, st.ny, st.fontPx * 1.2)
  plate.addColorStop(0, 'rgba(8,2,18,.6)')
  plate.addColorStop(1, 'rgba(8,2,18,0)')
  return {
    crown: [crystalSprite(st, false, 1), crystalSprite(st, true, -1)],
    dust,
    crownR: st.fontPx * 0.78,
    plate
  }
}

/** Posição de um cristal da coroa (com o balanço), escreve em `out`. */
function crownAt(st: GeodeStage, song: Song, i: number, t: number, out: { x: number; y: number }): void {
  const c = CROWN[i]
  out.x = st.cx + Math.sin(c.a) * song.crownR * 1.15 * c.d
  out.y = st.ny - st.fontPx * 0.15 - Math.cos(c.a) * song.crownR * c.d + Math.sin(t * 0.004 + i * 1.3) * 4 * st.unit
}

const P = { x: 0, y: 0 }

function drawCrown(ctx: CanvasRenderingContext2D, st: GeodeStage, song: Song, t: number, alpha: number): void {
  for (let i = 0; i < CROWN.length; i++) {
    const k = easeOutBack(prog(t, REFORM_AT + i * 45, REFORM_AT + 260 + i * 45))
    if (k <= 0) continue
    crownAt(st, song, i, t, P)
    ctx.globalCompositeOperation = 'lighter'
    drawGlow(ctx, i % 2 ? '#f0abfc' : '#c084fc', P.x, P.y - st.fontPx * 0.14, st.fontPx * 0.3 * k, 0.55 * alpha)
    ctx.globalCompositeOperation = 'source-over'
    stamp(ctx, song.crown[i % 2], P.x, P.y, CROWN[i].a * 0.8, CROWN[i].s * k, alpha)
  }
}

/** Faíscas da detonação: voam, congelam no ar e depois caem devagar brilhando. */
function drawDust(ctx: CanvasRenderingContext2D, st: GeodeStage, song: Song, t: number, alpha: number): void {
  if (t < DETONATE_AT) return
  const te = shardClock(t)
  const fly = 300 * (1 - Math.exp(-te / 300))
  const fall = Math.max(0, t - FREEZE_TO)
  const ice = freezeAt(t)
  const d = song.dust
  for (let i = 0; i < d.length; i += 6) {
    const x = d[i] + d[i + 2] * fly + Math.sin(fall * 0.003 + d[i + 5]) * 10 * st.unit
    const y = d[i + 1] + d[i + 3] * fly + d[i + 4] * fall
    const tw = ice > 0 ? 1 : 0.55 + 0.45 * Math.sin(t * 0.012 + d[i + 5])
    const s = (ice > 0 ? 14 : 9) * st.unit * tw
    sparkle(ctx, x, y, s, ice > 0 ? '#e0f2fe' : i % 4 ? '#f5d0fe' : '#ffffff', alpha * tw, d[i + 5])
  }
  ctx.globalAlpha = 1
}

/** Os cristais cantam: arcos abertos que saem de cada um, crescem e somem. */
function drawSongArcs(ctx: CanvasRenderingContext2D, st: GeodeStage, song: Song, t: number, alpha: number): void {
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'
  for (let k = 0; k < SONG; k++) {
    const lt = t - (SONG_FROM + k * 85)
    if (lt <= 0 || lt >= SONG_LIFE) continue
    const u = lt / SONG_LIFE
    crownAt(st, song, k % CROWN.length, t, P)
    const rad = (10 + 260 * easeOut(u)) * st.unit
    const start = CROWN[k % CROWN.length].a - Math.PI / 2 - 0.6 + ((k * 0.9) % 1.2)
    const span = 0.9 + 0.5 * (((k * 7) % 3) / 2)
    ctx.strokeStyle = SONG_COLORS[k % SONG_COLORS.length]
    // Halo largo e o fio claro (a onda de luz).
    ctx.globalAlpha = alpha * (1 - u) * 0.35
    ctx.lineWidth = (16 - 10 * u) * st.unit
    ctx.beginPath()
    ctx.arc(P.x, P.y - st.fontPx * 0.15, rad, start, start + span)
    ctx.stroke()
    ctx.globalAlpha = alpha * (1 - u)
    ctx.lineWidth = (4 - 2.5 * u) * st.unit
    ctx.stroke()
  }
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

/** O segundo impacto: clarão, luz explodindo e três arcos abertos fortes. */
function drawReformBurst(ctx: CanvasRenderingContext2D, st: GeodeStage, t: number): void {
  const lt = t - REFORM_AT
  if (lt < 0 || lt > 700) return
  const u = lt / 700
  ctx.globalCompositeOperation = 'lighter'
  drawGlow(ctx, '#f0abfc', st.cx, st.ny, st.reach * (0.25 + 0.6 * easeOut(u)), 0.9 * (1 - u))
  ctx.lineCap = 'round'
  for (let k = 0; k < 5; k++) {
    const v = Math.max(0, u - k * 0.04)
    ctx.strokeStyle = SONG_COLORS[k]
    ctx.globalAlpha = (1 - v) * 0.8
    ctx.lineWidth = (8 - 6 * v) * st.unit
    const rad = st.fontPx * (0.75 + (k % 3) * 0.16) + st.reach * (0.4 + 0.1 * k) * easeOut(v)
    const start = k * 1.37 + 0.5
    ctx.beginPath()
    ctx.arc(st.cx + ((k % 3) - 1) * st.fontPx * 0.15, st.ny + ((k % 2) - 0.5) * st.fontPx * 0.12, rad, start, start + 0.45 + 0.1 * (k % 3))
    ctx.stroke()
  }
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

export function drawSong(
  ctx: CanvasRenderingContext2D,
  st: GeodeStage,
  song: Song,
  num: GeodeNumber,
  t: number,
  alpha: number
): void {
  if (t >= REFORM_AT) {
    ctx.globalAlpha = alpha
    ctx.fillStyle = song.plate
    ctx.fillRect(st.cx - st.fontPx * 1.3, st.ny - st.fontPx * 1.3, st.fontPx * 2.6, st.fontPx * 2.6)
    ctx.globalCompositeOperation = 'lighter'
    drawGlow(ctx, '#a855f7', st.cx, st.ny, st.fontPx * 1.6, 0.3 * alpha)
    ctx.globalCompositeOperation = 'source-over'
    const pop = 1 + 0.1 * (1 - easeOut(prog(t, REFORM_AT, REFORM_AT + 260)))
    ctx.save()
    ctx.translate(st.cx, st.ny)
    ctx.scale(pop, pop)
    ctx.translate(-st.cx, -st.ny)
    drawCrystalNumber(ctx, st, num, prog(t, SWEEP_FROM, SWEEP_TO), alpha)
    ctx.restore()
    drawCrown(ctx, st, song, t, alpha)
    drawSongArcs(ctx, st, song, t, alpha)
    drawReformBurst(ctx, st, t)
  }
  drawDust(ctx, st, song, t, alpha)
}
