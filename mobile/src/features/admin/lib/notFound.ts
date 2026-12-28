// Cópia do desktop (frontend/src/renderer/src/features/admin/lib/notFound.ts): mantenha os dois iguais.
import { ApiError } from '../../../shared/api/client'

/** A conta ou o servidor não existe (404): não adianta tentar de novo. */
export function isNotFound(err: unknown): boolean {
  return err instanceof ApiError && err.status === 404
}
