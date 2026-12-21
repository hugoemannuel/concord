import { onWsEvent, type WsEvent } from '../../../shared/api/ws'
import { useConnectionStore } from '../../../shared/store/connectionStore'
import { useAuthStore } from '../../auth/store/authStore'
import { useFriendStore } from '../../friends/store/friendStore'
import { useProfileCardStore } from '../../profile/store/profileCardStore'
import { useFriendNicknameStore } from '../store/friendNicknameStore'
import { usePersonalNoteStore } from '../store/personalNoteStore'
import { forgetDrafts } from './draftQueue'
import { friendsChanged } from './friendNames'

/** Mudança feita em outro aparelho meu (estes eventos só vão para mim). */
export function handlePersonalEvent(event: WsEvent): void {
  if (!event.type.startsWith('personal:')) return
  const p = (event.payload ?? {}) as { user_id?: string; nickname?: string; note?: string }
  if (!p.user_id) return
  if (event.type === 'personal:nickname') useFriendNicknameStore.getState().apply(p.user_id, p.nickname ?? '')
  // Só atualiza nota que já foi aberta aqui; as outras são lidas ao abrir o cartão.
  if (event.type === 'personal:note' && p.user_id in usePersonalNoteStore.getState().notes)
    usePersonalNoteStore.getState().apply(p.user_id, p.note ?? '')
}

/** O visitante sem conta não tem amigos nem notas. */
const loadNicknames = (): void => {
  if (useAuthStore.getState().user) void useFriendNicknameStore.getState().load()
}

/**
 * Mantém os apelidos de amigos em dia: a cada (re)conexão, quando a lista de
 * amigos muda (desfazer a amizade tira o apelido; voltar traz de novo) e pelos
 * eventos dos meus outros aparelhos. Trocar de conta limpa tudo. Chamado uma
 * vez na entrada do app; devolve o "desligar".
 */
export function startPersonalNotesSync(): () => void {
  const offs = [
    onWsEvent(handlePersonalEvent),
    useConnectionStore.subscribe((state, prev) => {
      if (state.ws.phase === 'open' && prev.ws.phase !== 'open') loadNicknames()
    }),
    useFriendStore.subscribe((state, prev) => {
      if (prev.loaded && state.loaded && friendsChanged(prev.friends, state.friends)) loadNicknames()
    }),
    useAuthStore.subscribe((state, prev) => {
      if (state.user?.id === prev.user?.id) return
      useFriendNicknameStore.getState().reset()
      usePersonalNoteStore.getState().reset()
      forgetDrafts()
      // O cartão fica por cima até do login: fechado, o rascunho some da tela.
      useProfileCardStore.getState().close()
    })
  ]
  return () => offs.forEach((off) => off())
}
