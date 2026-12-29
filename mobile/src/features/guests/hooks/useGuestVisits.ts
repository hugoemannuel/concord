import { useShallow } from 'zustand/react/shallow'
import { useNow } from '../../../shared/hooks/useNow'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { useServersStore } from '../../servers/store/serversStore'
import type { GuestPass } from '../api/guestInvites'
import { liveVisits, visitOf, visitsOutsideServers } from '../lib/guestVisits'
import { useGuestVisitsStore } from '../store/guestVisitsStore'

/** As visitas do trilho: as que ainda valem, sem as de servidor de que já sou membro. */
export function useRailVisits(): GuestPass[] {
  const now = useNow(30_000)
  const live = useGuestVisitsStore(useShallow((s) => liveVisits(s.visits, now)))
  const memberOf = useServersStore(useShallow((s) => s.servers.map((server) => server.id)))
  return visitsOutsideServers(live, memberOf)
}

/** A visita ativa no servidor (ou null). */
export function useVisit(serverId: string | null | undefined): GuestPass | null {
  const now = useNow(30_000)
  return useGuestVisitsStore((s) => visitOf(s.visits, serverId ?? undefined, now))
}

/** Estou na call de um servidor que só visito? A visita (a tela da chamada mostra só o que o visitante pode). */
export function useCallVisit(): GuestPass | null {
  const serverId = useCallSessionStore((s) => s.serverId)
  return useRailVisits().find((visit) => visit.server_id === serverId) ?? null
}
