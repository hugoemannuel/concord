// Cópia do desktop (frontend/src/renderer/src/features/invitelinks/hooks/useInviteLinks.ts): mantenha os dois iguais.
import { useEffect, useState } from 'react'
import { useNow } from '../../../shared/hooks/useNow'
import { listInviteLinks, type InviteLink, type InviteLinkOptions } from '../api/inviteLinks'
import { newLink, revokeLink } from '../lib/inviteActions'
import { mergeCreated, stillActive } from '../lib/inviteOptions'

export interface InviteLinks {
  /** null enquanto carrega. */
  links: InviteLink[] | null
  failed: boolean
  now: number
  reload: () => void
  create: (options: InviteLinkOptions) => Promise<InviteLink | null>
  /** true se o convite saiu (ou já não existia). */
  revoke: (linkId: string) => Promise<boolean>
}

/** Os convites ativos do servidor: só os meus (`mine`) ou todos (quem gerencia). */
export function useInviteLinks(serverId: string, mine: boolean): InviteLinks {
  const [links, setLinks] = useState<InviteLink[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const now = useNow()
  useEffect(() => {
    let cancelled = false
    listInviteLinks(serverId, mine).then(
      (list) => !cancelled && setLinks((local) => mergeCreated(list, local)),
      () => !cancelled && setFailed(true)
    )
    return () => {
      cancelled = true
    }
  }, [serverId, mine, attempt])
  return {
    links: links && stillActive(links, now),
    failed,
    now,
    reload: () => {
      setFailed(false)
      setAttempt((n) => n + 1)
    },
    create: async (options) => {
      const link = await newLink(serverId, options)
      if (link) setLinks((list) => [link, ...(list ?? [])])
      return link
    },
    revoke: async (linkId) => {
      const gone = await revokeLink(serverId, linkId)
      if (gone) setLinks((list) => (list ?? []).filter((l) => l.id !== linkId))
      return gone
    }
  }
}
