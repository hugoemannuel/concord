import { useGlobalSearchParams, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { trackGoneChannels, type GoneChannels } from '../lib/goneChannels'
import { isSuspended } from '../lib/suspension'
import { useSelectedServerStore } from '../store/selectedServerStore'
import { useServersStore } from '../store/serversStore'

const NONE: GoneChannels = new Map()

function useGoneChannels(): GoneChannels {
  const [gone, setGone] = useState(NONE)
  useEffect(
    () =>
      useServersStore.subscribe((now, before) => {
        if (now.channelsByServer !== before.channelsByServer) setGone((g) => trackGoneChannels(g, before.channelsByServer, now.channelsByServer))
      }),
    []
  )
  return gone
}

/** O servidor da tela da frente, se ela não abre mais nada: o canal (ou o canal do tópico) sumiu, ou ele foi suspenso. */
function useClosedServer(): string | undefined {
  const { serverId, channelId, parentId } = useGlobalSearchParams<{ serverId?: string; channelId?: string; parentId?: string }>()
  const suspended = useServersStore((s) => isSuspended(s.servers.find((sv) => sv.id === serverId)))
  const goneFrom = useGoneChannels().get(channelId ?? parentId ?? '')
  return suspended ? serverId : goneFrom
}

/**
 * Ninguém fica numa tela vazia: canal apagado (ou que a pessoa deixou de ver) e servidor suspenso levam ao início, no
 * servidor. Só pela tela da frente: com uma conversa por cima, vale quando a pessoa volta para o canal.
 */
export function useClosedScreens(): void {
  const router = useRouter()
  const serverId = useClosedServer()
  useEffect(() => {
    if (!serverId) return
    useSelectedServerStore.getState().select(serverId)
    router.dismissTo('/')
  }, [serverId, router])
}
