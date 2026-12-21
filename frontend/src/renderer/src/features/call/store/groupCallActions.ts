import { showToast } from '../../../shared/store/toastStore'
import { errorMessage } from '../../../shared/lib/errorMessage'
import { startCall } from '../api/calls'
import { ringGroupCall } from '../api/groupCalls'
import { getGroupSession, useCallStore } from './callStore'
import { useIncomingCallStore } from './incomingCallStore'

/** Liga para o grupo (ou entra, se alguém ligou antes), com a câmera se for de vídeo. */
export async function startGroupCall(conversationId: string, video = false): Promise<void> {
  const entered = await getGroupSession()?.enter(
    conversationId,
    async () => (await startCall({ type: 'group', conversation_id: conversationId })).id,
    'Não foi possível iniciar a chamada.'
  )
  if (entered && video) await useCallStore.getState().toggleCamera()
}

/** "Entrar": a chamada que já está em andamento no grupo. */
export async function joinGroupCall(conversationId: string, callId: string): Promise<void> {
  const incoming = useIncomingCallStore.getState()
  // Entrar pelo aviso com ela tocando é atender.
  if (incoming.call?.callId === callId) incoming.clear()
  await getGroupSession()?.join(conversationId, callId)
}

/** Chama de novo quem não entrou. */
export async function callAgain(callId: string, userIds: string[]): Promise<void> {
  try {
    const { ringing } = await ringGroupCall(callId, userIds)
    if (ringing.length === 0) showToast.info('Não dá para chamar agora.')
  } catch (err) {
    showToast.error(errorMessage(err, 'Não foi possível chamar.'))
  }
}
