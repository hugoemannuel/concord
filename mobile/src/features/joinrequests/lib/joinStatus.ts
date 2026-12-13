// Cópia do desktop (frontend/src/renderer/src/features/joinrequests/lib/joinStatus.ts): mantenha os dois iguais.
import type { JoinStatus } from '../api/joinRequests'

const HOUR = 60 * 60 * 1000

/** "Pedido recusado..." com as horas que faltam (para cima, no mínimo 1). */
export function declinedText(retryAt: string | undefined, now: Date): string {
  if (!retryAt) return 'Pedido recusado.'
  const hours = Math.max(1, Math.ceil((new Date(retryAt).getTime() - now.getTime()) / HOUR))
  return `Pedido recusado. Você pode pedir de novo em ${hours} h.`
}

export const canRequest = (status: JoinStatus): boolean => status.state === 'none'

/** O que o rodapé do perfil do servidor mostra; null = nada. */
export type JoinActionView = { kind: 'request' } | { kind: 'pending' } | { kind: 'declined'; text: string }

export function joinActionView(status: JoinStatus | null, now: Date): JoinActionView | null {
  switch (status?.state) {
    case 'none':
      return { kind: 'request' }
    case 'pending':
      return { kind: 'pending' }
    case 'declined':
      return { kind: 'declined', text: declinedText(status.retry_at, now) }
    default:
      return null
  }
}
