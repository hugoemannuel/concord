import { EMBER, HOT, ORANGE, PALE } from './voidArt'
import { LEAN, TILT } from './voidHole'
import type { VoidStage } from './voidStage'

/**
 * Fios de matéria do disco do marco 80 girando no plano dele, cada um na sua
 * velocidade (os de dentro mais rápidos). Dão estrutura ao disco quando a
 * câmera cai nele e mostram o colapso em espiral atrás do número.
 */

const STREAMS = 28
const COLORS = [HOT, ORANGE, EMBER, '#ffd89a', PALE, ORANGE] as const

export interface Streams {
  /** Raio (em raios da sombra), ângulo de começo, tamanho do arco, largura e cor. */
  f: Float32Array
  a: Float32Array
  len: Float32Array
  w: Float32Array
  c: Uint8Array
}

export function makeStreams(r: () => number): Streams {
  const s: Streams = {
    f: new Float32Array(STREAMS),
    a: new Float32Array(STREAMS),
    len: new Float32Array(STREAMS),
    w: new Float32Array(STREAMS),
    c: new Uint8Array(STREAMS)
  }
  for (let i = 0; i < STREAMS; i++) {
    s.f[i] = 1.15 + r() ** 1.3 * 2.2
    s.a[i] = r() * Math.PI * 2
    s.len[i] = 0.3 + r() * 1.3
    s.w[i] = 0.6 + r() ** 2 * 3
    s.c[i] = Math.floor(r() * COLORS.length)
  }
  return s
}

/**
 * Os fios no plano do disco, de escala `size` e girando `spin` (rad no raio
 * da sombra; mais longe gira menos). `inward` (0–1) puxa tudo para a sombra.
 */
export function drawStreams(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  s: Streams,
  size: number,
  spin: number,
  inward: number,
  alpha: number
): void {
  if (alpha <= 0.002 || size <= 0.002) return
  ctx.save()
  ctx.translate(st.cx, st.ny)
  ctx.rotate(LEAN)
  ctx.scale(1, TILT)
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'
  for (let i = 0; i < STREAMS; i++) {
    const f = 1.05 + (s.f[i] - 1.05) * (1 - inward)
    const a = s.a[i] + spin / f ** 1.5
    ctx.globalAlpha = alpha * (0.35 + 0.65 * (1 - (s.f[i] - 1.15) / 2.2))
    ctx.strokeStyle = COLORS[s.c[i]]
    ctx.lineWidth = s.w[i] * st.unit * (1 + inward)
    ctx.beginPath()
    ctx.arc(0, 0, st.rs * f * size, a, a + s.len[i] * (1 + inward))
    ctx.stroke()
  }
  ctx.restore()
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}
