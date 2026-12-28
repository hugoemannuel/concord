import { useRouter } from 'expo-router'
import { afterRules } from '../../boasvindas/lib/afterRules'
import { callController } from '../../call/lib/callRuntime'
import type { Channel } from '../api/channels'
import { useServersStore } from '../store/serversStore'

const NONE: Channel[] = []

/** A sala aberta de um evento é um canal de voz do servidor: o nome dela e o "Entrar na sala". */
export function useEventRooms(serverId: string, onLeave: () => void): { roomNameOf: (channelId: string) => string | null; onJoinRoom: (channelId: string) => void } {
  const router = useRouter()
  const channels = useServersStore((s) => s.channelsByServer[serverId] ?? NONE)
  const find = (id: string): Channel | undefined => channels.find((c) => c.id === id)
  return {
    roomNameOf: (id) => find(id)?.name ?? null,
    onJoinRoom: (id) => {
      const channel = find(id)
      if (!channel) return
      onLeave()
      afterRules(serverId, () => {
        void callController.joinChannel({ id, name: channel.name, serverId })
        router.push('/chamada')
      })
    }
  }
}
