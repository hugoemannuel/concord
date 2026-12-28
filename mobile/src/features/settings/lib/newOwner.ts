import type { ServerMember } from '../../servers/api/members'
import { canTransferTo } from '../../servers/lib/ownershipTransfer'

/** Quem pode receber o servidor (não eu, não bot), filtrado pela busca (apelido, nome ou @). */
export function newOwnerCandidates(members: readonly ServerMember[], meId: string | undefined, query: string): ServerMember[] {
  const term = query.trim().toLowerCase()
  return members.filter((member) => {
    if (!canTransferTo({ viewerIsOwner: true, meId, member })) return false
    return !term || [member.nickname, member.display_name, member.username].some((v) => v?.toLowerCase().includes(term))
  })
}
