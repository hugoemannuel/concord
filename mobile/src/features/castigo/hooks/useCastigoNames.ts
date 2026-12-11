import { useParticipantsStore } from '../../call/store/participantsStore'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { personName } from '../lib/castigo'

const NONE: never[] = []

/** Nome de quem está na votação: o da call primeiro, depois o do servidor. */
export function useCastigoNames(serverId: string | null): (userId: string) => string {
  const people = useParticipantsStore((s) => s.people)
  const members = useServerMembersStore((s) => (serverId ? s.byServer[serverId] : undefined) ?? NONE)
  return (userId) => personName(userId, people, members)
}
