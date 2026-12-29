import { useEffect } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { useBoasVindasStore } from '../../boasvindas/store/boasVindasStore'
import { callController } from '../../call/lib/callRuntime'
import { isInCall, useCallSessionStore } from '../../call/store/callSessionStore'
import { useVoiceChannelsStore } from '../../call/store/voiceChannelsStore'
import { useUnreadStore } from '../../chat/store/unreadStore'
import type { Server } from '../api/servers'
import { forgetChannels } from '../lib/localChannels'
import { suspensionChanges } from '../lib/suspension'
import { useChannelEditorStore } from '../store/channelEditorStore'
import { useServerMembersStore } from '../store/serverMembersStore'
import { useServersStore } from '../store/serversStore'

/** O convite antigo entra na voz só com o canal: aí quem diz o servidor é a lista de canais. */
function leaveCallIn(serverId: string): void {
  const call = useCallSessionStore.getState()
  if (!isInCall(call) || call.kind !== 'channel') return
  const channels = useServersStore.getState().channelsByServer[serverId] ?? []
  if (call.serverId === serverId || channels.some((c) => c.id === call.channelId)) void callController.leave()
}

/** Suspenso: sai da voz dele e esquece o que havia (as telas dele fecham em useClosedScreens). */
function suspend(serverId: string): void {
  leaveCallIn(serverId)
  forgetChannels(serverId)
  useServerMembersStore.getState().forget(serverId)
  useUnreadStore.getState().forgetServer(serverId)
  useVoiceChannelsStore.getState().replace(serverId, [])
  useBoasVindasStore.getState().forget(serverId)
  const editor = useChannelEditorStore.getState()
  if (editor.dialog?.serverId === serverId) editor.close()
}

function apply(before: Server[], now: Server[]): void {
  const { suspended, reactivated } = suspensionChanges(before, now)
  suspended.forEach(suspend)
  // Um menu aberto durante a suspensão guardou "não deu para carregar os canais".
  reactivated.forEach(forgetChannels)
}

/**
 * Servidor suspenso ou reativado pela equipe, pela lista de servidores: ela muda na hora com o server:update e, com o
 * app em segundo plano (sem conexão para ouvir), quando é relida na volta.
 */
export function useSuspensionLive(): void {
  const signedIn = useAuthStore((s) => s.status === 'signedIn')
  useEffect(() => {
    if (!signedIn) return
    apply([], useServersStore.getState().servers)
    return useServersStore.subscribe((now, before) => {
      if (now.servers !== before.servers) apply(before.servers, now.servers)
    })
  }, [signedIn])
}
