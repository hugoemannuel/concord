import { useCallback } from 'react'
import type { CallUser } from '../../call/lib/callTypes'
import { GUEST_COPY } from '../lib/guestCopy'
import { useGuestRosterStore } from '../store/guestRosterStore'

/** O participante com "· Visitante" no nome do tile (quem entrou por link). */
export function guestTagged(user: CallUser, guest: boolean): CallUser {
  return guest ? { ...user, display_name: `${user.display_name} · ${GUEST_COPY.badge}` } : user
}

/** Marca os visitantes da call em que estou: `const tag = useGuestTag()` e `user={tag(pessoa)}` no tile. */
export function useGuestTag(): (user: CallUser) => CallUser {
  const ids = useGuestRosterStore((s) => s.ids)
  return useCallback((user) => guestTagged(user, ids.includes(user.id)), [ids])
}
