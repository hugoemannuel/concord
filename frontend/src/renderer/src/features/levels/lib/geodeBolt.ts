/**
 * Relâmpago roxo do marco 50 (erupção e o talho do número): um traço
 * quebrado entre dois pontos, com o desvio tirado de um hash da semente (o
 * mesmo quadro sai igual, sem alocar). Pinta halo magenta somado, corpo rosa
 * quente e o fio branco.
 */

/** Número pseudoaleatório 0–1 de (semente, i), sem estado. */
export function hash01(seed: number, i: number): number {
  const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453
  return v - Math.floor(v)
}

/** Traça o raio de (x0, y0) a (x1, y1) em `n` trechos (sem pintar). */
export function traceBolt(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  seed: number,
  n: number,
  jitter: number
): void {
  const dx = x1 - x0
  const dy = y1 - y0
  const len = Math.hypot(dx, dy) || 1
  const nx = -dy / len
  const ny = dx / len
  ctx.moveTo(x0, y0)
  for (let i = 1; i < n; i++) {
    const u = i / n
    const env = Math.sin(u * Math.PI)
    // Duas oitavas: a curva grande e o serrilhado fino.
    const big = Math.sin(u * Math.PI * 2 + hash01(seed, 0) * 6) * 0.6
    const fine = (hash01(seed, i) - 0.5) * 2
    const off = (big + fine * 0.7) * jitter * len * env
    ctx.lineTo(x0 + dx * u + nx * off, y0 + dy * u + ny * off)
  }
  ctx.lineTo(x1, y1)
}

/** Pinta o caminho atual como raio: halo largo, corpo e o fio branco. */
export function strokeBolt(ctx: CanvasRenderingContext2D, width: number, alpha: number): void {
  if (alpha <= 0.002) return
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.globalCompositeOperation = 'lighter'
  ctx.strokeStyle = '#db2777'
  ctx.globalAlpha = 0.35 * alpha
  ctx.lineWidth = width * 5
  ctx.stroke()
  ctx.strokeStyle = '#f9a8d4'
  ctx.globalAlpha = 0.85 * alpha
  ctx.lineWidth = width * 1.8
  ctx.stroke()
  ctx.strokeStyle = '#ffffff'
  ctx.globalAlpha = alpha
  ctx.lineWidth = width * 0.6
  ctx.stroke()
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}
