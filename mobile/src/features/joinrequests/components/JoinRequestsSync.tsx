import { useJoinRequestsSync } from '../hooks/useJoinRequestsSync'

/** Escuta os pedidos de entrada em tempo real (a tela só existe logado). Não desenha nada. */
export function JoinRequestsSync() {
  useJoinRequestsSync()
  return null
}
