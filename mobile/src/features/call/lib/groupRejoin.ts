import { ApiError } from '../../../shared/api/client'

interface Deps {
  rejoinCall: (callId: string) => Promise<void>
  /** Assina de novo os eventos: a assinatura da reconexão foi recusada se o servidor já tinha me tirado. */
  subscribe: (callId: string) => void
  /** Não estou mais nela: acabou (404), saí do grupo (403) ou fui para outra em outro aparelho (409). */
  onEnded: () => void
}

/**
 * Depois de uma queda do WebSocket, o servidor pode ter me tirado da chamada do grupo: entra de novo (não muda nada
 * para quem ainda está nela). false = não estou mais nela. Servidor fora do ar: segue como está.
 */
export async function rejoinGroupCall(callId: string, deps: Deps): Promise<boolean> {
  try {
    await deps.rejoinCall(callId)
    deps.subscribe(callId)
  } catch (err) {
    if (err instanceof ApiError && [403, 404, 409].includes(err.status)) {
      deps.onEnded()
      return false
    }
  }
  return true
}
