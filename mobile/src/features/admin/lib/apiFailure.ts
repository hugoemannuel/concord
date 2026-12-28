// Cópia do desktop (frontend/src/renderer/src/features/admin/lib/apiFailure.ts): mantenha os dois iguais.
import { ApiError } from '../../../shared/api/client'

/**
 * Por que o portão do painel não abriu: 404/403 = não é do time (a tela não
 * revela que o painel existe); o resto dá para tentar de novo.
 */
export function accessFailure(err: unknown): 'not-found' | 'error' {
  const denied = err instanceof ApiError && (err.status === 404 || err.status === 403)
  return denied ? 'not-found' : 'error'
}
