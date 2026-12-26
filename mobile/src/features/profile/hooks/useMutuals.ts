import { useEffect, useState } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { getRelationship, type Friend, type MutualServer } from '../../friends/api/friends'

export interface MutualsState {
  servers: MutualServer[]
  friends: Friend[]
  loading: boolean
}

const EMPTY: MutualsState = { servers: [], friends: [], loading: false }

/** Servidores e amigos em comum com outra pessoa (no próprio perfil não busca nada). */
export function useMutuals(userId: string): MutualsState {
  const meId = useAuthStore((s) => s.user?.id)
  const isMe = Boolean(meId && meId === userId)
  const [loaded, setLoaded] = useState<{ userId: string; servers: MutualServer[]; friends: Friend[] } | null>(null)
  const [settledFor, setSettledFor] = useState<string | null>(null)

  useEffect(() => {
    if (isMe) return
    let cancelled = false
    getRelationship(userId)
      .then((rel) => {
        if (!cancelled) {
          setLoaded({ userId, servers: rel.mutual_servers ?? [], friends: rel.mutual_friends ?? [] })
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setSettledFor(userId)
      })
    return () => {
      cancelled = true
    }
  }, [userId, isMe])

  if (isMe) return EMPTY
  const current = loaded?.userId === userId ? loaded : null
  return {
    servers: current?.servers ?? [],
    friends: current?.friends ?? [],
    loading: !current && settledFor !== userId
  }
}
