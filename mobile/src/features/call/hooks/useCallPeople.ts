import { useMemo } from 'react'
import { withFriendNicknames } from '../../personalNotes/lib/friendNames'
import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'
import type { CallUser } from '../lib/callTypes'
import { useCallSessionStore } from '../store/callSessionStore'
import { useParticipantsStore } from '../store/participantsStore'

/** Os outros na chamada; na DM e no grupo, com o apelido que dei a eles (na de canal, nada muda). */
export function useCallPeople(): CallUser[] {
  const people = useParticipantsStore((s) => s.people)
  const direct = useCallSessionStore((s) => s.kind === 'dm' || s.kind === 'group')
  const nicknames = useFriendNicknameStore((s) => s.nicknames)
  return useMemo(() => (direct ? withFriendNicknames(people, nicknames) : people), [direct, people, nicknames])
}
