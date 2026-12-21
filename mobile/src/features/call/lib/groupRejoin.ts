import { ApiError } from '../../../shared/api/client'

interface Deps {
  acceptCall: (callId: string) => Promise<void>
  /** A chamada acabou, ou não sou mais do grupo. */
  onEnded: () => void
}

/**
 * Depois de uma queda do WebSocket, o servidor pode ter me tirado da chamada do grupo: entra de novo (não muda nada
 * para quem ainda está nela). false = não estou mais nela. Servidor fora do ar: segue como está.
 */
export async function rejoinGroupCall(callId: string, deps: Deps): Promise<boolean> {
  try {
    await deps.acceptCall(callId)
  } catch (err) {
    if (err instanceof ApiError && (err.status === 403 || err.status === 404)) {
      deps.onEnded()
      return false
    }
  }
  return true
}
