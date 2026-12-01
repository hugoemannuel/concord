import { easeOut, prog, window4 } from './sceneKit'
import { bloom, HOT, ORANGE, type VoidArt } from './voidArt'
import type { VoidStage } from './voidStage'
import { drawStreams, type Streams } from './voidStreams'
import { VOID_TITLE_MS, WHITE_HOLE_MS } from './voidTimeline'
import { drawTube, type Tunnel } from './voidTunnel'

/**
 * O buraco branco do marco 80 (segundo impacto): o tubo inteiro explode para
 * fora (nuvens, costelas, placas e riscos voando pela câmera em todas as
 * profundidades), a luz estoura do centro e a matéria do disco sai girando,
 * abre em órbita e se junta; o 80 nasce soltando fagulhas pela borda.
 */

/** Explosão do centro: o tubo correndo ao contrário, rápido, e a luz. */
function burst(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  art: VoidArt,
  tn: Tunnel,
  t: number
): void {
  const lt = t - WHITE_HOLE_MS
  const a = 1 - prog(lt, 120, 600)
  if (lt < 0 || a <= 0.002) return
  drawTube(ctx, st, tn, st.cx, st.ny, 0.35 + lt * 0.0032, lt * 0.002, a)
  ctx.globalCompositeOperation = 'lighter'
  const e = easeOut(prog(lt, 0, 450))
  bloom(ctx, art.white, st.cx, st.ny, st.reach * (0.25 + 1.3 * e), 0.9 * (1 - prog(lt, 0, 320)))
  bloom(ctx, art.hot, st.cx, st.ny, st.reach * (0.15 + 0.9 * e), 0.7 * a)
}

/** A matéria do disco saindo em órbita (o disco abrindo e os fios girando). */
function orbit(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  art: VoidArt,
  s: Streams,
  t: number
): void {
  const a = window4(
    t,
    WHITE_HOLE_MS + 20,
    WHITE_HOLE_MS + 120,
    VOID_TITLE_MS + 80,
    VOID_TITLE_MS + 450
  )
  if (a <= 0.002) return
  const open = easeOut(prog(t, WHITE_HOLE_MS, WHITE_HOLE_MS + 380))
  const close = prog(t, VOID_TITLE_MS - 100, VOID_TITLE_MS + 450)
  const size = (0.6 + 1.9 * open) * (1 - 0.35 * close)
  const sp = art.disk
  if (sp.canvas) {
    ctx.save()
    ctx.translate(st.cx, st.ny)
    ctx.scale(1, 0.38)
    ctx.rotate(t * 0.006)
    ctx.scale(size, size)
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = a * 0.55
    ctx.drawImage(sp.canvas, sp.x, sp.y, sp.w, sp.h)
    ctx.restore()
  }
  drawStreams(ctx, st, s, size, (t - WHITE_HOLE_MS) * 0.012, 0, a)
}

/** Fagulhas saindo da borda do número quando ele nasce incandescente. */
function sparks(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  outline: Float32Array,
  t: number
): void {
  const lt = t - VOID_TITLE_MS
  const a = 1 - prog(lt, 150, 650)
  if (lt < -40 || a <= 0.002) return
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'
  ctx.lineWidth = Math.max(1, 1.6 * st.unit)
  for (let i = 0; i < outline.length; i += 2) {
    const x = outline[i]
    const y = outline[i + 1]
    const d = Math.hypot(x, y) || 1
    const life = (((lt * 0.004 + i * 0.137) % 1) + 1) % 1
    const out = st.fontPx * (0.04 + 0.22 * life)
    const len = st.fontPx * 0.06 * (1 - life)
    ctx.globalAlpha = a * (1 - life)
    ctx.strokeStyle = i % 4 ? HOT : ORANGE
    ctx.beginPath()
    ctx.moveTo(st.cx + x + (x / d) * out, st.ny + y + (y / d) * out)
    ctx.lineTo(st.cx + x + (x / d) * (out + len), st.ny + y + (y / d) * (out + len))
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

export function drawWhiteHole(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  art: VoidArt,
  tn: Tunnel,
  s: Streams,
  t: number
): void {
  burst(ctx, st, art, tn, t)
  orbit(ctx, st, art, s, t)
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

export function drawBirthSparks(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  outline: Float32Array,
  t: number
): void {
  sparks(ctx, st, outline, t)
  ctx.globalCompositeOperation = 'source-over'
}
