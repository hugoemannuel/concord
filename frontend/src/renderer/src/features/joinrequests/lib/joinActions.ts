import { ApiError } from '../../../shared/api/client'
import { showToast } from '../../../shared/store/toastStore'
import { cancelJoinRequest, sendJoinRequest, type JoinStatus } from '../api/joinRequests'

/** Pede para entrar e devolve o estado novo (null se falhou; o aviso já saiu). */
export async function requestToJoin(serverId: string, serverName: string): Promise<JoinStatus | null> {
  try {
    const status = await sendJoinRequest(serverId)
    showToast.success(`Pedido enviado para ${serverName}.`)
    return status
  } catch (err) {
    // Recusado há pouco (o estado na tela estava velho): mostra a espera.
    if (err instanceof ApiError && err.code === 'cooldown') {
      return { state: 'declined', retry_at: err.body.retry_at as string | undefined }
    }
    showToast.error('Não foi possível enviar o pedido.')
    return null
  }
}

/** Cancela o pedido; já resolvido ou cancelado em outro aparelho conta como cancelado. */
export async function cancelRequest(serverId: string): Promise<JoinStatus | null> {
  try {
    await cancelJoinRequest(serverId)
  } catch (err) {
    if (!(err instanceof ApiError && err.status === 404)) {
      showToast.error('Não foi possível cancelar o pedido.')
      return null
    }
  }
  return { state: 'none' }
}
