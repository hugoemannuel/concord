import { useEffect } from 'react'
import { onRealtimeReconnect } from '../../../shared/api/realtime'
import { onWsEvent, type WsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { useFriendsStore } from '../../friends/store/friendsStore'
import { forgetDrafts } from '../lib/draftQueue'
import { friendsChanged } from '../lib/friendNames'
import { useFriendNicknameStore } from '../store/friendNicknameStore'
import { usePersonalNoteStore } from '../store/personalNoteStore'

/** A amizade mudou: desfazer tira o apelido, voltar traz de novo (o servidor só manda os de amigos). */
const friendshipChanged = (type: string): boolean =>
  type === 'friend:request:accepted' || type === 'friend:removed' || type.startsWith('relationship:')

function handleEvent(event: WsEvent): void {
  if (friendshipChanged(event.type)) {
    void useFriendNicknameStore.getState().load()
    return
  }
  const p = (event.payload ?? {}) as { user_id?: string; nickname?: string; note?: string }
  if (!p.user_id) return
  if (event.type === 'personal:nickname') useFriendNicknameStore.getState().apply(p.user_id, p.nickname ?? '')
  // Só atualiza nota que já foi aberta aqui; as outras são lidas ao abrir o perfil.
  if (event.type === 'personal:note' && p.user_id in usePersonalNoteStore.getState().notes) usePersonalNoteStore.getState().apply(p.user_id, p.note ?? '')
}

/** Apelidos de amigos e notas em dia: carrega ao entrar e ao reconectar, segue os meus outros aparelhos e limpa ao sair. */
export function usePersonalNotesLive(): void {
  const meId = useAuthStore((s) => (s.status === 'signedIn' ? s.user?.id : undefined))
  useEffect(() => {
    if (!meId) return
    const load = (): void => void useFriendNicknameStore.getState().load()
    load()
    const offReconnect = onRealtimeReconnect(load)
    const offEvents = onWsEvent(handleEvent)
    // Aceitar um pedido aqui não gera evento para mim: quem mostra é a lista de amigos.
    const offFriends = useFriendsStore.subscribe((s, prev) => {
      if (friendsChanged(prev.friends, s.friends)) load()
    })
    return () => {
      offReconnect()
      offEvents()
      offFriends()
      useFriendNicknameStore.getState().reset()
      usePersonalNoteStore.getState().reset()
      forgetDrafts()
    }
  }, [meId])
}
