import { useCallback, useEffect, useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { createGuestInvite, listGuestInvites, removeGuest, revokeGuestInvite, type CreateGuestInviteInput, type GuestInviteSummary } from '../api/guestInvites'
import { guestErrorMessage } from '../lib/guestErrors'
import { guestLink } from '../lib/guestLink'

export type InviteChoices = Omit<CreateGuestInviteInput, 'channel_id'>

export interface GuestInvitesState {
  invites: GuestInviteSummary[]
  /** loading: primeira leitura · failed: não deu para ler (oferece tentar de novo). */
  list: 'loading' | 'ready' | 'failed'
  /** Link recém-gerado (o token só aparece na resposta de criar). */
  link: string | null
  creating: boolean
  create: (input: InviteChoices) => Promise<void>
  revoke: (id: string) => Promise<void>
  remove: (serverId: string, userId: string) => Promise<void>
  reload: () => Promise<void>
  clearLink: () => void
}

const failed = (err: unknown, fallback: string): void => showToast(guestErrorMessage(err, fallback), 'error')

/** Os links ativos do canal; se a releitura falha, fica a lista que já estava na tela. */
function useInviteList(channelId: string): Pick<GuestInvitesState, 'invites' | 'list' | 'reload'> {
  const [invites, setInvites] = useState<GuestInviteSummary[]>([])
  const [list, setList] = useState<GuestInvitesState['list']>('loading')
  const reload = useCallback(async () => {
    try {
      setInvites(await listGuestInvites(channelId))
      setList('ready')
    } catch {
      setList((now) => (now === 'ready' ? now : 'failed'))
    }
  }, [channelId])
  useEffect(() => void reload(), [reload])
  return { invites, list, reload }
}

/** Os links de visitante do canal: gerar, listar, revogar e expulsar. */
export function useGuestInvites(channelId: string): GuestInvitesState {
  const { invites, list, reload } = useInviteList(channelId)
  const [link, setLink] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)

  const create = async (input: InviteChoices): Promise<void> => {
    setCreating(true)
    try {
      const created = await createGuestInvite({ ...input, channel_id: channelId })
      setLink(guestLink(created.token))
      await reload()
    } catch (err) {
      failed(err, 'Não foi possível gerar o link.')
    } finally {
      setCreating(false)
    }
  }

  const act = async (run: () => Promise<void>, failure: string): Promise<void> => {
    await run().catch((err: unknown) => failed(err, failure))
    await reload()
  }

  return {
    invites,
    list,
    link,
    creating,
    create,
    reload,
    revoke: (id) => act(() => revokeGuestInvite(id), 'Não foi possível revogar o link.'),
    remove: (serverId, userId) => act(() => removeGuest(serverId, userId), 'Não foi possível expulsar o visitante.'),
    clearLink: () => setLink(null)
  }
}
