// Cópia do desktop (frontend/src/renderer/src/features/palpites/lib/saldo.ts): mantenha os dois iguais.
/**
 * O saldo dos palpites é o dos pontos comprados (internal/creditos, em
 * centavos: 1 ponto = 100). Chega pelo GET /palpites/pontos e por dois
 * avisos do WS que dizem a mesma coisa: palpite:pontos e creditos:saldo.
 * Puro.
 */
import type { WsEvent } from '../../../shared/api/ws'
import { CREDITS_BALANCE } from '../../creditos/api/creditos'
import { PALPITE_POINTS, type PointsView } from '../api/palpites'

/** O saldo exato em centavos; servidor antigo (sem balance_cents), os pontos inteiros. */
export function balanceOf(v: { points: number; balance_cents?: number }): number {
  return v.balance_cents ?? v.points * 100
}

const centsIn = (payload: unknown): number | undefined => {
  const cents = (payload as { balance_cents?: unknown }).balance_cents
  return typeof cents === 'number' ? cents : undefined
}

/**
 * Os pontos depois de um aviso do WS; null = o aviso não muda nada. O
 * creditos:saldo só vale com o servidor novo (o GET já trouxe
 * balance_cents): no antigo, créditos e pontos eram saldos separados.
 */
export function pointsAfterEvent(v: PointsView, e: WsEvent): PointsView | null {
  if (e.type === PALPITE_POINTS) {
    const { points } = e.payload as { points: number }
    return { ...v, points, balance_cents: centsIn(e.payload) }
  }
  const cents = centsIn(e.payload)
  if (e.type !== CREDITS_BALANCE || v.balance_cents === undefined || cents === undefined) {
    return null
  }
  return { ...v, points: Math.floor(cents / 100), balance_cents: cents }
}
