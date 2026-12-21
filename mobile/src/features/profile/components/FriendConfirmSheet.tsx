import { showToast } from '../../../shared/store/toastStore'
import { ConfirmSheet } from '../../../shared/ui/ConfirmSheet'
import { useFriendsStore } from '../../friends/store/friendsStore'
import { friendName } from '../../personalNotes/lib/friendNames'
import { friendNicknames } from '../../personalNotes/store/friendNicknameStore'
import type { ProfileData } from '../lib/profileTypes'

export type FriendConfirmKind = 'remove' | 'block'

/** Avisa quando a ação de amizade não deu certo (a lista de amigos já muda sozinha quando dá). */
export const toastIfFailed = (outcome: 'ok' | 'error'): void => {
  if (outcome === 'error') showToast('Não foi possível concluir a ação.', 'error')
}

/** "Remover X dos amigos?" e "Bloquear X?" (os mesmos textos da aba Amigos). */
export function FriendConfirmSheet({ kind, profile, onClose }: { kind: FriendConfirmKind; profile: ProfileData; onClose: () => void }) {
  const store = useFriendsStore.getState
  const name = friendName(profile, friendNicknames())
  if (kind === 'remove') {
    return (
      <ConfirmSheet title="Remover amigo" confirmLabel="Confirmar" onConfirm={async () => toastIfFailed(await store().remove(profile.username))} onClose={onClose}>
        {`Remover ${name} dos amigos?`}
      </ConfirmSheet>
    )
  }
  return (
    <ConfirmSheet title="Bloquear" confirmLabel="Confirmar" onConfirm={async () => toastIfFailed(await store().block(profile.id))} onClose={onClose}>
      {`Bloquear ${name}?`}
    </ConfirmSheet>
  )
}
