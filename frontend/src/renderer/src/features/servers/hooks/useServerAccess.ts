import { useMemo } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { useServerStore } from '../store/serverStore'
import { serverAccess, type ServerAccess, type ServerAccessInput } from '../lib/serverAccess'
import { useTopicStore } from '../../topics/store/topicStore'

// Lido na hora da pergunta, sem assinar o store: atividade num tópico não
// redesenha a tela toda. Quem mostra o tópico já assina o tópico.
const topicOf: ServerAccessInput['topicOf'] = (id) => useTopicStore.getState().byId[id]

/**
 * O que o usuário pode no servidor aberto (cargos, canais privados,
 * hierarquia). Recalcula quando cargos, membros ou canais mudam.
 */
export function useServerAccess(): ServerAccess {
  const ownerId = useServerStore((s) => s.currentServer?.owner_id)
  const members = useServerStore((s) => s.currentMembers)
  const roles = useServerStore((s) => s.roles)
  const channels = useServerStore((s) => s.channels)
  const meId = useAuthStore((s) => s.user?.id)

  return useMemo(
    () => serverAccess({ ownerId, meId, members, roles, channels, topicOf }),
    [ownerId, meId, members, roles, channels]
  )
}
