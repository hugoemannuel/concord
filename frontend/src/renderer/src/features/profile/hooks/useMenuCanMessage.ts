import { useEffect } from 'react'
import { useRelationship } from '../../friends/store/friendStore'
import type { Server, ServerMember } from '../../servers/api/servers'
import { canMessage } from '../lib/profileRelationship'
import { useProfileStore } from '../store/profileStore'
import type { UserMenuTarget } from '../store/userMenuStore'

/**
 * O menu de contexto oferece "Mensagem"? Só o servidor oficial muda a resposta:
 * lá, o vínculo do perfil diz se há amizade ou outro servidor em comum. Enquanto
 * ele não chega, não oferece. Bot e conversa que já existe ficam como sempre.
 */
export function useMenuCanMessage(
  target: Pick<UserMenuTarget, 'userId' | 'conversationId'>,
  server: Pick<Server, 'official'> | null,
  member: Pick<ServerMember, 'is_bot'> | undefined
): boolean {
  const { userId, conversationId } = target
  const relationship = useRelationship(userId)
  const link = useProfileStore((s) => s.profiles[userId]?.relationship)
  const fetchProfile = useProfileStore((s) => s.fetchProfile)
  const byOfficial = Boolean(server?.official && member && !member.is_bot && !conversationId)

  useEffect(() => {
    if (byOfficial) void fetchProfile(userId)
  }, [byOfficial, userId, fetchProfile])

  return !byOfficial || canMessage(link ?? 'official_server', relationship)
}
