// Cópia do desktop (frontend/src/renderer/src/shared/lib/chart/geometry.ts): mantenha os dois iguais.
// Geometria dos gráficos de linha e de barra. Puro.

/** Teto do eixo: 1, 2, 2,5 ou 5 × 10ⁿ logo acima do maior valor. */
export function niceMax(values: (number | null)[]): number {
  const top = Math.max(0, ...values.map((v) => v ?? 0))
  if (top <= 0) return 1
  const magnitude = 10 ** Math.floor(Math.log10(top))
  const step = [1, 1.5, 2, 2.5, 5, 10].find((m) => m * magnitude >= top) ?? 10
  return step * magnitude
}

/**
 * Caminho SVG da série; valor null = lacuna. Um ponto sozinho entre lacunas ganha
 * um traço de tamanho zero (h0), que a ponta redonda desenha como um pingo.
 */
export function chartPath(
  values: (number | null)[],
  width: number,
  height: number,
  max: number
): string {
  const step = values.length > 1 ? width / (values.length - 1) : 0
  let path = ''
  let pen = false
  values.forEach((value, i) => {
    if (value === null) {
      pen = false
      return
    }
    const x = Math.round(i * step * 10) / 10
    const y = Math.round((height - (Math.min(value, max) / max) * height) * 10) / 10
    const alone = !pen && values[i + 1] == null
    path += `${pen ? 'L' : 'M'}${x},${y}${alone ? 'h0' : ''}`
    pen = true
  })
  return path
}

/** Índice do ponto mais perto de x (−1 sem pontos). */
export function nearestIndex(x: number, width: number, count: number): number {
  if (count <= 0) return -1
  if (count === 1) return 0
  const i = Math.round((x / width) * (count - 1))
  return Math.max(0, Math.min(count - 1, i))
}
