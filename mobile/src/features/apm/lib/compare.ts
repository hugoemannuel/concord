// Cópia do desktop (frontend/src/renderer/src/features/apm/lib/compare.ts): mantenha os dois iguais.
// Comparação com o período anterior (o de mesmo tamanho, logo antes). Puro.

/** Tempo: menor é melhor. Fatia (falhas): menor é melhor, em pontos. Volume: nem bom nem ruim. */
export type Measure = 'tempo' | 'fatia' | 'volume'
export type Trend = 'melhor' | 'pior' | 'subiu' | 'caiu' | 'igual' | 'sem-base'

/** Diferença pequena é ruído, não melhora nem piora. */
const NOISE: Record<Measure, { ratio: number; min: number }> = {
  tempo: { ratio: 0.1, min: 2 },
  fatia: { ratio: 0.1, min: 0.1 },
  volume: { ratio: 0.1, min: 0 }
}

export function trendOf(now: number, before: number | null | undefined, measure: Measure): Trend {
  if (before == null) return 'sem-base'
  const change = now - before
  const { ratio, min } = NOISE[measure]
  if (Math.abs(change) <= Math.max(min, before * ratio)) return 'igual'
  if (measure === 'volume') return change > 0 ? 'subiu' : 'caiu'
  return change > 0 ? 'pior' : 'melhor'
}

const TREND_TEXT: Record<Exclude<Trend, 'sem-base'>, string> = {
  melhor: 'melhorou',
  pior: 'piorou',
  subiu: 'subiu',
  caiu: 'caiu',
  igual: 'igual'
}

/** "piorou, antes 120 ms"; sem o que comparar, diz isso. */
export function trendText(trend: Trend, before: string): string {
  return trend === 'sem-base'
    ? 'sem dados de antes para comparar'
    : `${TREND_TEXT[trend]}, antes ${before}`
}

/** A seta do lado do texto: para onde o número foi (não se é bom ou ruim). */
export function trendArrow(
  now: number,
  before: number | null | undefined,
  trend: Trend
): 'sobe' | 'desce' | null {
  if (before == null || trend === 'igual' || trend === 'sem-base') return null
  return now > before ? 'sobe' : 'desce'
}

/** Pedidos mínimos para o número querer dizer algo (com 10 pedidos, "1%" não existe). */
export const MIN_SAMPLE = { p50: 5, p95: 20, p99: 100 } as const

export const enoughFor = (percentile: keyof typeof MIN_SAMPLE, count: number): boolean =>
  count >= MIN_SAMPLE[percentile]
