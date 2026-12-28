import { router } from 'expo-router'
import { showToast } from '../../../shared/store/toastStore'
import { afterRules } from '../../boasvindas/lib/afterRules'
import { INVITE_COPY } from '../lib/callInviteCopy'
import { callController } from '../lib/callRuntime'
import { useCallSessionStore } from '../store/callSessionStore'

/**
 * Entra no canal de voz em que o amigo está (cartão "Ativo agora") e abre a chamada. Numa chamada direta ou de grupo,
 * não troca: avisa, como no desktop.
 */
export function joinFriendCall(target: { serverId: string; channelId: string; name: string }): void {
  const { phase, kind } = useCallSessionStore.getState()
  if (phase !== 'idle' && kind !== 'channel') return showToast(INVITE_COPY.alreadyInDmCall, 'error')
  afterRules(target.serverId, () => {
    void callController.joinChannel({ id: target.channelId, name: target.name, serverId: target.serverId })
    router.push('/chamada')
  })
}
