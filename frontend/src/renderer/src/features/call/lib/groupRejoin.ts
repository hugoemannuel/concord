import { ApiError } from '../../../shared/api/client'
import { acceptCall } from '../api/calls'

/**
 * Volta a se registrar na chamada do grupo depois de uma queda (entrar de novo não muda nada
 * para quem ainda está nela). 'over': acabou; 'removed': não sou mais do grupo; 'unknown':
 * servidor fora do ar, a próxima reconexão tenta.
 */
export async function rejoinGroupCall(
  callId: string
): Promise<'ok' | 'over' | 'removed' | 'unknown'> {
  try {
    await acceptCall(callId)
    return 'ok'
  } catch (err) {
    if (!(err instanceof ApiError)) return 'unknown'
    if (err.status === 404) return 'over'
    return err.status === 403 ? 'removed' : 'unknown'
  }
}
