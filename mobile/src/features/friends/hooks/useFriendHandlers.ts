import { useMemo, useState } from 'react'
import { useStableCallback } from '../../../shared/hooks/useStableCallback'
import { showToast } from '../../../shared/store/toastStore'
import { getOrCreateConversationWith } from '../../chat/api/conversations'
import type { OpenConversationArgs } from '../../chat/components/DirectMessages'
import type { Friend } from '../api/friends'
import type { FriendHandlers } from '../components/FriendItemRow'
import type { ListedPerson } from '../lib/friendSections'
import { useFriendsStore, type ActionOutcome } from '../store/friendsStore'

interface Options {
  onOpenConversation: (args: OpenConversationArgs) => void
  onOpenProfile?: (userId: string) => void
}

/** Avisa se a ação falhou (a lista continua como estava). */
async function warnIfFailed(action: Promise<ActionOutcome>): Promise<void> {
  if ((await action) === 'error') showToast('Não foi possível concluir a ação.', 'error')
}

/** O que os botões da tela de Amigos fazem, e a pessoa do menu "Mais opções" aberto. */
export function useFriendHandlers({ onOpenConversation, onOpenProfile }: Options): { on: FriendHandlers; menu: Friend | null; closeMenu: () => void } {
  const [menu, setMenu] = useState<Friend | null>(null)
  const message = useStableCallback(async (person: ListedPerson) => {
    try {
      const { id } = await getOrCreateConversationWith(person.id)
      onOpenConversation({ id, title: person.display_name, type: 'dm' })
    } catch {
      showToast('Não foi possível abrir a conversa.', 'error')
    }
  })
  const openProfile = useStableCallback((person: ListedPerson) => onOpenProfile?.(person.id))
  const hasProfile = onOpenProfile !== undefined
  const on = useMemo<FriendHandlers>(() => {
    const store = useFriendsStore.getState
    return {
      open: hasProfile ? openProfile : undefined,
      message: (p) => void message(p),
      // O menu usa a pessoa como ela é (a denúncia leva o nome de verdade), não com o apelido da lista.
      more: (p) => setMenu(store().friends.find((f) => f.id === p.id) ?? p),
      accept: (p) => void warnIfFailed(store().accept(p.username)),
      decline: (p) => void warnIfFailed(store().decline(p.username)),
      cancel: (p) => void warnIfFailed(store().cancel(p.username)),
      unblock: (p) => void warnIfFailed(store().unblock(p.id))
    }
  }, [hasProfile, openProfile, message])
  return { on, menu, closeMenu: () => setMenu(null) }
}
