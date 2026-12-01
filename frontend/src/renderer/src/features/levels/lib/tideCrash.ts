import { drawGlow, easeOut, prog } from './sceneKit'
import { stamp } from './sceneSprite'
import type { TideArt } from './tideArt'
import type { CrashArt } from './tideCrashArt'
import type { TideStage } from './tideStage'
import { CURTAIN_TO, TIDE_IMPACT_MS, whiteOut } from './tideTimeline'

/**
 * A explosão do impacto do marco 40, depois que o tubo fecha: branco total
 * por 2 quadros, riscos radiais saindo do centro, respingos brancos-azulados
 * voando contra a câmera (somando luz), a cortina de bolhas subindo e
 * rodopiando (a passagem para o fundo do mar), lâminas de água e gotas
 * escorrendo na "lente". Riscos, respingos grandes e lâminas são geometria
 * fixa da cena; gotas da lente e respingos pequenos são partículas do
 * orçamento.
 */

const SPLASH_MS = 760
const BURST_MS = 460
const LENS_FROM = 1560
const LENS_TO = 3300
const RAYS = 30
const CHUNKS = 9
const SHEETS = 4

export interface Splash {
  cos: Float32Array
  sin: Float32Array
  v: Float32Array
  size: Float32Array
}

export interface LensDrop {
  x: number
  y0: number
  size: number
  at: number
  speed: number
}

/** Geometria fixa da explosão: [ângulo, velocidade, largura|tamanho, giro]… */
export interface Burst {
  rays: Float32Array
  chunks: Float32Array
  sheets: Float32Array
}

export function makeSplash(n: number, r: () => number): Splash {
  const sp = {
    cos: new Float32Array(n),
    sin: new Float32Array(n),
    v: new Float32Array(n),
    size: new Float32Array(n)
  }
  for (let i = 0; i < n; i++) {
    const a = (i / Math.max(1, n)) * Math.PI * 2 + r() * 0.5
    sp.cos[i] = Math.cos(a)
    sp.sin[i] = Math.sin(a)
    sp.v[i] = 0.35 + r() * 0.75
    sp.size[i] = 4 + r() * 4
  }
  return sp
}

export function makeLens(st: TideStage, n: number, r: () => number): LensDrop[] {
  return Array.from({ length: n }, (_, i) => {
    const left = i % 2 === 0
    const edge = r() * st.w * 0.26
    return {
      x: left ? edge + 12 : st.w - edge - 12,
      y0: st.h * (0.05 + r() * 0.55),
      size: (7 + r() * 9) * st.unit,
      at: LENS_FROM + r() * 380,
      speed: 0.02 + r() * 0.05
    }
  })
}

export function makeBurst(st: TideStage, r: () => number): Burst {
  const rays = new Float32Array(RAYS * 3)
  for (let i = 0; i < RAYS; i++) {
    rays[i * 3] = (i / RAYS) * Math.PI * 2 + r() * 0.15
    rays[i * 3 + 1] = 0.5 + r() * 0.8
    rays[i * 3 + 2] = (1.5 + r() * 4) * st.unit
  }
  const chunks = new Float32Array(CHUNKS * 4)
  for (let i = 0; i < CHUNKS; i++) {
    chunks[i * 4] = (i / CHUNKS) * Math.PI * 2 + r() * 0.5
    chunks[i * 4 + 1] = 0.25 + r() * 0.45
    chunks[i * 4 + 2] = (14 + r() * 22) * st.unit
    chunks[i * 4 + 3] = (r() - 0.5) * 0.008
  }
  const sheets = new Float32Array(SHEETS * 3)
  for (let i = 0; i < SHEETS; i++) {
    sheets[i * 3] = st.w * ((i + 0.2 + r() * 0.6) / SHEETS)
    sheets[i * 3 + 1] = (34 + r() * 40) * st.unit
    sheets[i * 3 + 2] = 0.55 + r() * 0.5
  }
  return { rays, chunks, sheets }
}

/** Riscos de movimento saindo do centro (a água espirrando em todas as direções). */
function drawRays(ctx: CanvasRenderingContext2D, st: TideStage, burst: Burst, lt: number): void {
  const d = 1 - Math.exp(-lt / 160)
  // Risco curto (borrão de movimento), mais longo quando a gota está mais rápida.
  const streak = (30 + 220 * Math.exp(-lt / 160)) * st.unit
  ctx.strokeStyle = '#f8fbff'
  ctx.lineCap = 'round'
  ctx.globalAlpha = 1 - prog(lt, BURST_MS * 0.4, BURST_MS)
  for (let i = 0; i < burst.rays.length; i += 3) {
    const a = burst.rays[i]
    const outer = st.reach * burst.rays[i + 1] * (0.2 + d)
    const inner = Math.max(st.reach * 0.12, outer - streak)
    ctx.lineWidth = burst.rays[i + 2]
    ctx.beginPath()
    ctx.moveTo(st.cx + Math.cos(a) * inner, st.ny + Math.sin(a) * inner)
    ctx.lineTo(st.cx + Math.cos(a) * outer, st.ny + Math.sin(a) * outer)
    ctx.stroke()
  }
}

/** Um respingo: corpo irregular esticado no sentido do voo, borda acesa e gotas se soltando atrás. */
function drawSpray(
  ctx: CanvasRenderingContext2D,
  s: number,
  len: number,
  seed: number,
  a: number
): void {
  const j1 = 0.8 + 0.4 * Math.sin(seed * 3.1)
  const j2 = 0.8 + 0.4 * Math.sin(seed * 5.7)
  ctx.beginPath()
  ctx.moveTo(-len, 0)
  ctx.quadraticCurveTo(-len * 0.4, -s * 0.6 * j1, 0, -s * 0.8)
  ctx.quadraticCurveTo(s * 1.15, -s * 0.25 * j2, s * 0.85, s * 0.35)
  ctx.quadraticCurveTo(0, s * 0.95 * j2, -len * 0.45, s * 0.35 * j1)
  ctx.closePath()
  ctx.globalAlpha = 0.5 * a
  ctx.fillStyle = '#dbeafe'
  ctx.fill()
  ctx.globalAlpha = 0.9 * a
  ctx.stroke()
  ctx.globalAlpha = 0.8 * a
  ctx.beginPath()
  for (let k = 0; k < 3; k++) {
    const x = -len * (0.75 + 0.35 * k)
    const y = s * 0.45 * Math.sin(seed * 2 + k * 1.9)
    const r = s * 0.2 * (1 - k * 0.25)
    ctx.moveTo(x + r, y)
    ctx.arc(x, y, r, 0, Math.PI * 2)
  }
  ctx.fill()
}

/** Respingos voando contra a câmera: somam luz (nunca cobrem de cinza), freiam e somem. */
function drawSprays(ctx: CanvasRenderingContext2D, st: TideStage, burst: Burst, lt: number): void {
  const d = easeOut(prog(lt, 0, BURST_MS * 0.6))
  const a = 1 - prog(lt, BURST_MS * 0.2, BURST_MS * 0.6)
  if (a <= 0) return
  ctx.globalCompositeOperation = 'lighter'
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 1.6 * st.unit
  for (let i = 0; i < burst.chunks.length; i += 4) {
    const ang = burst.chunks[i]
    const far = st.reach * burst.chunks[i + 1] * (0.3 + 1.2 * d)
    const x = st.cx + Math.cos(ang) * far
    const y = st.ny + Math.sin(ang) * far
    const s = burst.chunks[i + 2] * (0.5 + 0.9 * d)
    drawGlow(ctx, '#93c5fd', x, y, s * 2.4, 0.45 * a)
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(ang)
    drawSpray(ctx, s, s * (1.5 + 2.5 * (1 - d)), i, a)
    ctx.restore()
  }
  ctx.globalCompositeOperation = 'source-over'
}

/** A explosão: respingos e riscos (meio segundo depois do impacto; o anel fica em tideRings). */
export function drawImpact(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  burst: Burst,
  t: number
): void {
  const lt = t - TIDE_IMPACT_MS
  if (lt < 0 || lt >= BURST_MS) return
  drawSprays(ctx, st, burst, lt)
  drawRays(ctx, st, burst, lt)
  ctx.globalAlpha = 1
}

/** Cortina de bolhas: sobe rodopiando e se desfaz, mostrando o fundo do mar. */
export function drawCurtain(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  art: CrashArt,
  t: number
): void {
  const p = prog(t, TIDE_IMPACT_MS, CURTAIN_TO)
  if (p <= 0 || p >= 1) return
  const rise = easeOut(p)
  stamp(ctx, art.curtain, 0, st.h * (0.15 - 1.3 * rise), 0, 1, (1 - p) ** 1.5)
  ctx.save()
  ctx.translate(st.cx, st.ny)
  ctx.rotate(0.6 * rise)
  ctx.scale(1.25 + 0.4 * rise, 1.25 + 0.4 * rise)
  ctx.translate(-st.cx, -st.ny - st.h * 0.9 * rise)
  stamp(ctx, art.curtain, 0, 0, 0, 1, 0.75 * (1 - p) ** 2)
  ctx.restore()
}

/** Lâminas de água escorrendo na lente logo depois do impacto. */
export function drawSheets(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  art: CrashArt,
  burst: Burst,
  t: number,
  fade: number
): void {
  const lt = t - TIDE_IMPACT_MS - 30
  if (lt <= 0 || lt > 1100) return
  const a = (1 - prog(lt, 600, 1100)) * fade
  for (let i = 0; i < burst.sheets.length; i += 3) {
    const width = burst.sheets[i + 1]
    const y = -width * 4 + lt * burst.sheets[i + 2] * st.unit * 1.4
    stamp(ctx, art.sheet, burst.sheets[i], y, 0, width, a)
  }
}

/** Branco por cima de tudo no impacto (total por menos de 2 quadros). */
export function drawWhite(ctx: CanvasRenderingContext2D, st: TideStage, t: number): void {
  const a = whiteOut(t)
  if (a <= 0) return
  // Branco cheio só no instante do impacto; depois o clarão soma luz (não acinzenta a cena).
  const full = a >= 1
  ctx.globalCompositeOperation = full ? 'source-over' : 'lighter'
  ctx.globalAlpha = full ? 1 : a * 0.7
  ctx.fillStyle = full ? '#ffffff' : '#bfdbfe'
  ctx.fillRect(0, 0, st.w, st.h)
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

/** Respingos: gotas que voam do centro contra a câmera, esticadas no sentido do voo. */
export function drawSplash(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  art: TideArt,
  sp: Splash,
  t: number,
  fade: number
): void {
  const lt = t - TIDE_IMPACT_MS - 20
  if (lt <= 0 || lt >= SPLASH_MS || sp.v.length === 0) return
  const d = 1 - Math.exp(-lt / 300)
  const a = (1 - prog(lt, SPLASH_MS * 0.55, SPLASH_MS)) * fade
  for (let i = 0; i < sp.v.length; i++) {
    const r = st.reach * sp.v[i] * (0.06 + d)
    const size = sp.size[i] * st.unit * (1 + 3 * d)
    const stretch = 1 + 1.2 * (1 - d)
    const angle = Math.atan2(sp.sin[i], sp.cos[i])
    stamp(
      ctx,
      art.drop,
      st.cx + sp.cos[i] * r,
      st.ny + sp.sin[i] * r,
      angle,
      size * stretch,
      a,
      1 / stretch
    )
  }
  ctx.globalAlpha = 1
}

/** Gotas na lente: aparecem depois da quebra e escorrem devagar, com rastro. */
export function drawLens(
  ctx: CanvasRenderingContext2D,
  art: TideArt,
  drops: LensDrop[],
  t: number,
  fade: number
): void {
  const out = 1 - prog(t, LENS_TO - 500, LENS_TO)
  if (out <= 0) return
  ctx.strokeStyle = '#bcd9ff'
  ctx.lineCap = 'round'
  for (const d of drops) {
    const lt = t - d.at
    if (lt <= 0) continue
    const y = d.y0 + (lt * d.speed + 0.00005 * lt * lt) * (d.size / 10)
    const a = prog(lt, 0, 90) * out * fade
    ctx.globalAlpha = 0.12 * a
    ctx.lineWidth = d.size * 0.2
    ctx.beginPath()
    ctx.moveTo(d.x, Math.max(d.y0, y - d.size * 5))
    ctx.lineTo(d.x, y)
    ctx.stroke()
    stamp(ctx, art.drop, d.x, y, 0, d.size, a, 1.15)
  }
  ctx.globalAlpha = 1
}
