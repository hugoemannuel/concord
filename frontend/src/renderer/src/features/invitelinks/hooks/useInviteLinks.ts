import { useEffect, useState } from 'react'
import { useNow } from '../../../shared/hooks/useNow'
import { listInviteLinks, type InviteLink, type InviteLinkOptions } from '../api/inviteLinks'
import { newLink, revokeLink } from '../lib/inviteActions'
import { stillActive } from '../lib/inviteOptions'

export interface InviteLinks {
  /** null enquanto carrega. */
  links: InviteLink[] | null
  failed: boolean
  now: number
  reload: () => void
  create: (options: InviteLinkOptions) => Promise<InviteLink | null>
  revoke: (linkId: string) => Promise<void>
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
      (list) => !cancelled && setLinks(list),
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
      if (await revokeLink(serverId, linkId)) setLinks((list) => (list ?? []).filter((l) => l.id !== linkId))
    }
  }
}
