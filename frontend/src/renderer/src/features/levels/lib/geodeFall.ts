import type { GeodeArt } from './geodeArt'
import { wallSpan } from './geodeArt'
import type { GeodeStage } from './geodeStage'
import { FALL_DEPTH } from './geodeTimeline'
import { drawGlow } from './sceneKit'
import { stamp, type Sprite } from './sceneSprite'

/**
 * A caverna do geodo do marco 50 vista de lado, numa profundidade da câmera:
 * o fundo com a rocha drusa e o brilho pulsando, as paredes de cristal em
 * três camadas de paralaxe (a da frente borrada e rápida), as estalactites
 * passando e o chão que chega no pouso. A mesma vista fica parada no fundo
 * para a erupção e o colosso.
 */

/** Quanto cada camada de parede anda por altura de tela descida e quanto dela fica para fora da tela. */
const LAYERS = [
  { speed: 0.85, inset: 0.04, alpha: 1 },
  { speed: 2.1, inset: 0.4, alpha: 1 }
] as const
/** A parede do fundo anda devagar. */
const BACK_SPEED = 0.3

/** Pontas enormes saindo das paredes: profundidade (alturas de tela), lado, tamanho e ângulo. */
const SPIKES = [
  { d: 0.9, x: 0.06, s: 1.1, a: -1.0 },
  { d: 1.7, x: 0.94, s: 1.5, a: 1.05 },
  { d: 2.6, x: 0.08, s: 1.2, a: -0.9 },
  { d: 3.4, x: 0.93, s: 1.3, a: 1.15 },
  { d: 4.3, x: 0.05, s: 1.4, a: -1.1 }
] as const

export interface Cavern {
  back: CanvasGradient
  glow: CanvasGradient
  /** Feixe de luz que desce do buraco lá em cima (salão do monólito). */
  beam: CanvasGradient
}

/** Feixes: posição no topo (fração da largura), inclinação, largura e fase. */
const SHAFTS = [
  { x: 0.3, lean: 0.12, w: 0.1, ph: 0 },
  { x: 0.46, lean: 0.05, w: 0.06, ph: 1.7 },
  { x: 0.58, lean: -0.04, w: 0.13, ph: 3.1 },
  { x: 0.74, lean: -0.13, w: 0.07, ph: 4.4 }
] as const

export function makeCavern(st: GeodeStage, c0: CanvasRenderingContext2D): Cavern {
  const back = c0.createLinearGradient(0, 0, 0, st.h)
  back.addColorStop(0, '#07020f')
  back.addColorStop(0.55, '#1a0733')
  back.addColorStop(1, '#2b0b4f')
  const glow = c0.createRadialGradient(st.cx, st.h * 0.62, 0, st.cx, st.h * 0.62, st.reach)
  glow.addColorStop(0, 'rgba(192,132,252,.55)')
  glow.addColorStop(0.35, 'rgba(126,34,206,.28)')
  glow.addColorStop(1, 'rgba(46,16,101,0)')
  const beam = c0.createLinearGradient(0, 0, 0, st.h)
  beam.addColorStop(0, 'rgba(245,208,254,.32)')
  beam.addColorStop(0.5, 'rgba(192,132,252,.12)')
  beam.addColorStop(1, 'rgba(126,34,206,0)')
  return { back, glow, beam }
}

/** Feixes de luz descendo e balançando devagar (luz somada). */
export function drawShafts(ctx: CanvasRenderingContext2D, st: GeodeStage, cav: Cavern, t: number, alpha: number): void {
  if (alpha <= 0.002) return
  ctx.globalCompositeOperation = 'lighter'
  ctx.fillStyle = cav.beam
  for (const s of SHAFTS) {
    const sway = Math.sin(t * 0.0012 + s.ph) * 0.02
    const x0 = st.w * (s.x + sway)
    const half = st.w * s.w * 0.5
    const x1 = x0 + st.w * (s.lean + sway) * 2
    ctx.globalAlpha = alpha * (0.7 + 0.3 * Math.sin(t * 0.003 + s.ph))
    ctx.beginPath()
    ctx.moveTo(x0 - half * 0.6, 0)
    ctx.lineTo(x0 + half * 0.6, 0)
    ctx.lineTo(x1 + half * 2, st.h)
    ctx.lineTo(x1 - half * 2, st.h)
    ctx.closePath()
    ctx.fill()
  }
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

/** Uma camada de parede dos dois lados, repetida na vertical, esticada pela velocidade. */
function drawWall(
  ctx: CanvasRenderingContext2D,
  st: GeodeStage,
  sp: Sprite,
  layer: (typeof LAYERS)[number],
  depth: number,
  stretch: number
): void {
  const span = wallSpan(st) * stretch
  const off = -((depth * st.h * layer.speed) % span)
  const x = -sp.w * layer.inset
  for (let y = off; y < st.h; y += span) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(1, stretch)
    ctx.globalAlpha = layer.alpha
    if (sp.canvas) ctx.drawImage(sp.canvas, 0, 0, sp.w, sp.h)
    ctx.translate(st.w - 2 * x, 0)
    ctx.scale(-1, 1)
    if (sp.canvas) ctx.drawImage(sp.canvas, 0, 0, sp.w, sp.h)
    ctx.restore()
  }
}

function drawSpikes(
  ctx: CanvasRenderingContext2D,
  st: GeodeStage,
  sp: Sprite,
  depth: number,
  stretch: number
): void {
  for (const s of SPIKES) {
    const y = (s.d - depth) * st.h * LAYERS[0].speed
    if (y < -sp.h * s.s * stretch || y > st.h) continue
    stamp(ctx, sp, st.w * s.x, y, s.a, s.s, 0.95, stretch)
  }
}

/** Fundo da caverna: rocha, pontinhos drusos (paralaxe lenta) e o brilho pulsando. */
function drawBack(
  ctx: CanvasRenderingContext2D,
  st: GeodeStage,
  art: GeodeArt,
  cav: Cavern,
  depth: number,
  t: number
): void {
  ctx.fillStyle = cav.back
  ctx.fillRect(0, 0, st.w, st.h)
  const span = wallSpan(st)
  const off = -((depth * st.h * BACK_SPEED) % span)
  if (art.back.canvas) {
    ctx.globalAlpha = 0.9
    ctx.drawImage(art.back.canvas, 0, off, st.w, span)
    ctx.drawImage(art.back.canvas, 0, off + span, st.w, span)
  }
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = 0.75 + 0.25 * Math.sin(t * 0.009)
  ctx.fillStyle = cav.glow
  ctx.fillRect(0, 0, st.w, st.h)
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

/** Riscos de velocidade passando (só com a câmera rápida). */
function drawStreaks(ctx: CanvasRenderingContext2D, st: GeodeStage, art: GeodeArt, depth: number, speed: number): void {
  if (speed <= 0.05 || !art.streaks.canvas) return
  const span = wallSpan(st)
  const off = -((depth * st.h * 1.4) % span)
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = Math.min(1, speed * 1.4)
  ctx.drawImage(art.streaks.canvas, 0, off, st.w, span)
  ctx.drawImage(art.streaks.canvas, 0, off + span, st.w, span)
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

/**
 * A caverna inteira na profundidade `depth` (alturas de tela) com velocidade
 * `speed` (0–1, estica as camadas como borrão de movimento).
 */
export function drawCavern(
  ctx: CanvasRenderingContext2D,
  st: GeodeStage,
  art: GeodeArt,
  cav: Cavern,
  depth: number,
  speed: number,
  t: number,
  behind: (ctx: CanvasRenderingContext2D, t: number) => void
): void {
  drawBack(ctx, st, art, cav, depth, t)
  const stretch = 1 + speed * 0.35
  drawStreaks(ctx, st, art, depth, speed)
  drawSpikes(ctx, st, art.spike, depth, stretch)
  drawWall(ctx, st, art.walls[0], LAYERS[0], depth, stretch)
  behind(ctx, t)
  const floorY = (FALL_DEPTH - depth) * st.h * LAYERS[0].speed
  if (floorY < st.h) stamp(ctx, art.floor, 0, floorY, 0, 1, 1)
  ctx.globalCompositeOperation = 'lighter'
  drawGlow(ctx, '#a855f7', st.cx, st.floor + floorY, st.w * 0.45, 0.4)
  ctx.globalCompositeOperation = 'source-over'
  drawWall(ctx, st, art.walls[1], LAYERS[1], depth, 1 + speed * 0.7)
  ctx.globalAlpha = 1
}
