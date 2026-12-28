// Cópia do desktop (frontend/src/renderer/src/features/apm/lib/routeDetail.ts): mantenha os dois iguais.
// O que o detalhe de uma rota conta com os números dela. Puro.
import type { ApmTrace, EndpointDetail, QueryRow } from '../api/apmTypes'
import { formatCount, formatPct } from './apmFormat'

/** Erros sem status: vieram da medição antiga, que não guardava. */
export function errorsWithoutStatus({
  errors,
  statuses
}: Pick<EndpointDetail, 'errors' | 'statuses'>): number {
  return Math.max(0, errors - statuses.reduce((sum, s) => sum + s.count, 0))
}

/** A consulta que mais se repete dentro de um pedido (null sem repetição). */
export function mostRepeated(queries: QueryRow[]): QueryRow | null {
  const repeated = queries.filter((q) => q.repeated_requests > 0)
  return repeated.reduce<QueryRow | null>(
    (top, q) => (top && top.max_per_request >= q.max_per_request ? top : q),
    null
  )
}

/** A explicação do N+1 desta rota. */
export function repeatedText(nPlusOnePct: number, top: QueryRow | null): string {
  const start = `Em ${formatPct(nPlusOnePct)} dos pedidos, a mesma consulta roda 3 vezes ou mais.`
  const fix = 'Em geral é uma busca para cada item de uma lista; buscar todos de uma vez resolve.'
  if (!top) return `${start} ${fix}`
  return `${start} A que mais repete chegou a ${formatCount(top.max_per_request)} vezes num pedido só. ${fix}`
}

const BUCKETS: Record<string, string> = { slow: 'Mais lento', typical: 'Típico', fast: 'Rápido' }

/** Que tipo de exemplo é: a falha importa mais que a velocidade. */
export function traceKind({ status, bucket }: Pick<ApmTrace, 'status' | 'bucket'>): string {
  return status >= 500 ? `Falha ${status}` : (BUCKETS[bucket] ?? 'Exemplo')
}

export const queriesLabel = (count: number): string =>
  count === 1 ? '1 consulta' : `${formatCount(count)} consultas`
