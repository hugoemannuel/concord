import { colossusSprite } from './geodeColossusArt'
import { fistSprite } from './geodeFistArt'
import type { GeodeStage } from './geodeStage'
import { COLOSSUS_FROM, EYES_AT, GEODE_IMPACT_MS, PUNCH_FROM, THRUST_AT } from './geodeTimeline'
import { drawGlow, easeInOut, easeOut, glow, prog, sparkle } from './sceneKit'
import { blit, type Sprite } from './sceneSprite'

/**
 * Ato 4 do marco 50: o guardião de cristal ocupa a parede do fundo. Os olhos
 * acendem no escuro enquanto os cristais ainda brotam, o corpo aparece com a
 * parede acendendo atrás, o peito pulsa, a poeira de cristal cai dos ombros e
 * a luz dele tinge a caverna. Ele recolhe o braço (os ombros sobem, a luz
 * junta no punho) e soca a câmera: o punho cresce com rastro até o ponto do
 * impacto, onde a tela racha.
 */

export interface Colossus {
  body: Sprite
  fist: Sprite
  /** Tamanho da caixa do corpo (px) e onde fica o topo da cabeça. */
  S: number
  x: number
  top: number
  /** Ponto do impacto na tela (centro dos nós dos dedos). */
  hitX: number
  hitY: number
  /** Largura do punho no impacto (px). */
  fistW: number
  /** Luz da parede atrás do corpo (a silhueta escura recorta nela). */
  back: CanvasGradient
  /** Luz que ele projeta na caverna (somada por cima do chão e dos cristais). */
  cast: CanvasGradient
}

export function makeColossus(st: GeodeStage, c0: CanvasRenderingContext2D, r: () => number): Colossus {
  const S = Math.min(st.w * 1.55, st.h * 1.6)
  const top = -st.h * 0.03
  const fistW = Math.min(st.w * 0.72, st.h * 0.85)
  const cy = top + S * 0.3
  const back = c0.createRadialGradient(st.cx, cy, 0, st.cx, cy, S * 0.75)
  back.addColorStop(0, 'rgba(240,171,252,.75)')
  back.addColorStop(0.35, 'rgba(139,92,246,.45)')
  back.addColorStop(1, 'rgba(49,46,129,0)')
  const cast = c0.createRadialGradient(st.cx, top + S * 0.45, 0, st.cx, top + S * 0.45, st.reach * 1.1)
  cast.addColorStop(0, 'rgba(236,72,153,.2)')
  cast.addColorStop(0.45, 'rgba(147,51,234,.1)')
  cast.addColorStop(1, 'rgba(67,56,202,0)')
  return {
    body: colossusSprite(S, r),
    fist: fistSprite(fistW * 0.5),
    S,
    x: st.cx,
    top,
    hitX: st.cx + st.w * 0.04,
    hitY: st.ny + st.fontPx * 0.1,
    fistW,
    back,
    cast
  }
}

/** O corpo aparecendo (0–1): antes disso só os olhos e um vulto no escuro. */
const revealAt = (t: number): number => easeOut(prog(t, COLOSSUS_FROM + 220, COLOSSUS_FROM + 480))
/** A antecipação do golpe (0–1): recolhe o braço e os ombros sobem. */
const windAt = (t: number): number => easeInOut(prog(t, PUNCH_FROM, THRUST_AT))
/** Batida do peito (0–1). */
const pulseAt = (t: number): number => 0.5 + 0.5 * Math.sin(t * 0.011) ** 3

const alive = (t: number): boolean => t >= COLOSSUS_FROM && t <= GEODE_IMPACT_MS + 40

/** O corpo dentro da parede (antes das paredes da frente e do chão). */
export function drawColossusBody(ctx: CanvasRenderingContext2D, st: GeodeStage, col: Colossus, t: number): void {
  if (!alive(t)) return
  const k = revealAt(t)
  const wind = windAt(t)
  const rise = (1 - k) * st.h * 0.06 - wind * st.h * 0.03
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = k * (0.75 + 0.25 * pulseAt(t))
  ctx.fillStyle = col.back
  ctx.fillRect(0, 0, st.w, st.h)
  ctx.globalCompositeOperation = 'source-over'
  ctx.save()
  ctx.translate(col.x, col.top + rise)
  ctx.scale(1 + 0.03 * wind, 1 + 0.03 * wind)
  // Um vulto escuro antes de acender (os olhos já brilham nele).
  ctx.globalAlpha = 0.25 + 0.75 * k
  blit(ctx, col.body)
  ctx.restore()
  drawCore(ctx, col, t, rise, k)
  drawEyes(ctx, st, col, t, rise)
  ctx.globalAlpha = 1
}

/** O brilho de dentro pulsando: o peito e os veios dos ombros. */
function drawCore(ctx: CanvasRenderingContext2D, col: Colossus, t: number, rise: number, k: number): void {
  const p = pulseAt(t) * k
  const S = col.S
  const y = col.top + rise
  ctx.globalCompositeOperation = 'lighter'
  drawGlow(ctx, '#ec4899', col.x, y + S * 0.46, S * (0.1 + 0.04 * p), 0.55 * p)
  drawGlow(ctx, '#a855f7', col.x - S * 0.36, y + S * 0.22, S * 0.08, 0.45 * p)
  drawGlow(ctx, '#a855f7', col.x + S * 0.36, y + S * 0.22, S * 0.08, 0.45 * p)
  ctx.globalCompositeOperation = 'source-over'
}

/** Olhos: acendem no escuro com um risco de luz e ardem de novo na antecipação. */
function drawEyes(ctx: CanvasRenderingContext2D, st: GeodeStage, col: Colossus, t: number, rise: number): void {
  const lit = prog(t, EYES_AT, EYES_AT + 90)
  if (lit <= 0) return
  const flare = Math.max(1 - prog(t, EYES_AT + 40, EYES_AT + 520), 0.8 * windAt(t))
  const S = col.S
  const y = col.top + rise + S * 0.256
  const g = glow('#f0abfc')
  ctx.globalCompositeOperation = 'lighter'
  for (let side = -1; side <= 1; side += 2) {
    const x = col.x + side * S * 0.036
    drawGlow(ctx, '#ec4899', x, y, S * 0.03 * (1 + flare), lit)
    // Fenda inclinada (bravo): mais baixa perto do nariz.
    ctx.globalAlpha = lit
    ctx.strokeStyle = '#ffffff'
    ctx.lineCap = 'round'
    ctx.lineWidth = S * 0.0075
    ctx.beginPath()
    ctx.moveTo(x + side * S * 0.022, y - S * 0.007)
    ctx.lineTo(x - side * S * 0.018, y + S * 0.005)
    ctx.stroke()
    const len = S * (0.08 + 0.35 * flare)
    ctx.globalAlpha = lit * (0.5 + 0.5 * flare)
    ctx.drawImage(g, x - len, y - S * 0.006, len * 2, S * 0.012)
  }
  ctx.globalAlpha = 1
  drawGlow(ctx, '#ffffff', col.x, y, st.w * 0.12 * flare, 0.3 * flare)
  ctx.globalCompositeOperation = 'source-over'
}

/** A luz do colosso tingindo o chão e os cristais da frente. */
export function drawColossusLight(ctx: CanvasRenderingContext2D, st: GeodeStage, col: Colossus, t: number): void {
  if (!alive(t)) return
  const a = revealAt(t) * (0.6 + 0.4 * pulseAt(t)) + 0.6 * windAt(t)
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = Math.min(1, a)
  ctx.fillStyle = col.cast
  ctx.fillRect(0, 0, st.w, st.h)
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

/**
 * Poeira de cristal caindo das ombreiras (as mesmas partículas viram as
 * faíscas da detonação depois): campos x, y, vx, vy, deriva, fase.
 */
export function drawShoulderDust(
  ctx: CanvasRenderingContext2D,
  st: GeodeStage,
  col: Colossus,
  dust: Float32Array,
  t: number
): void {
  const k = revealAt(t)
  if (k <= 0 || t > GEODE_IMPACT_MS) return
  const S = col.S
  for (let i = 0; i < dust.length; i += 6) {
    const ph = dust[i + 5]
    const side = (i / 6) % 2 ? 1 : -1
    const lt = (t - COLOSSUS_FROM + ph * 120) % 900
    const x = col.x + side * S * (0.24 + (ph % 1) * 0.24) + Math.sin(lt * 0.006 + ph) * 8 * st.unit
    const y = col.top + S * 0.16 + 0.0011 * lt * lt * st.unit
    const a = k * (1 - lt / 900)
    sparkle(ctx, x, y, (5 + (ph % 1) * 6) * st.unit, (i / 6) % 3 ? '#f5d0fe' : '#e0f2fe', a, ph + t * 0.004)
  }
  ctx.globalAlpha = 1
}

/** Posição e escala do punho no instante t (escreve em `out`). */
function fistAt(col: Colossus, t: number, out: { x: number; y: number; s: number }): void {
  const sx = col.x + col.S * 0.44
  const sy = col.top + col.S * 0.42
  const wind = windAt(t)
  const go = prog(t, THRUST_AT, GEODE_IMPACT_MS) ** 2
  // Antecipação: o punho recua para cima e para fora e encolhe um pouco.
  const bx = sx + col.S * 0.07 * wind
  const by = sy - col.S * 0.12 * wind
  out.x = bx + (col.hitX - bx) * go
  out.y = by + (col.hitY - by) * go
  out.s = 0.26 - 0.06 * wind + 1.8 * go
}

const P = { x: 0, y: 0, s: 0 }

/** O punho (na frente de tudo, com o antebraço sumindo atrás), a luz juntando e o rastro do golpe. */
export function drawFist(ctx: CanvasRenderingContext2D, col: Colossus, t: number): void {
  const k = revealAt(t)
  if (k <= 0 || !alive(t)) return
  fistAt(col, t, P)
  // Rastro: o punho de instantes atrás, cada vez mais apagado (só no disparo).
  const trail = t >= THRUST_AT ? 4 : 0
  for (let j = trail; j >= 0; j--) {
    fistAt(col, t - j * 16, P)
    ctx.save()
    ctx.translate(P.x, P.y)
    ctx.scale(P.s, P.s)
    ctx.globalAlpha = k * (j ? 0.32 / j : 1)
    blit(ctx, col.fist)
    ctx.restore()
  }
  // A luz junta no punho na antecipação e explode no disparo.
  const charge = windAt(t) * (0.6 + 0.4 * Math.sin(t * 0.05))
  ctx.globalCompositeOperation = 'lighter'
  drawGlow(ctx, '#ec4899', P.x, P.y - col.fistW * 0.2 * P.s, col.fistW * (0.35 + 0.4 * P.s), 0.35 + 0.5 * charge)
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}
