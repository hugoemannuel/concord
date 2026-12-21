import { ApiError } from '../../../shared/api/client'
import { rejoinCall } from '../api/calls'

/** 404: acabou; 403: não sou mais do grupo; 409: estou em outra chamada, em outro aparelho. */
const NOT_MINE_ANYMORE = [403, 404, 409]

/**
 * Volta a se registrar na chamada do grupo depois de uma queda (não muda nada para quem
 * ainda está nela). 'gone': não estou mais nela; 'unknown': servidor fora do ar, a próxima
 * reconexão tenta.
 */
export async function rejoinGroupCall(callId: string): Promise<'ok' | 'gone' | 'unknown'> {
  try {
    await rejoinCall(callId)
    return 'ok'
  } catch (err) {
    return err instanceof ApiError && NOT_MINE_ANYMORE.includes(err.status) ? 'gone' : 'unknown'
  }
}
