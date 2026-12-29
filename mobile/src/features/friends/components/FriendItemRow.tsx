import { memo } from 'react'
import type { FriendItem, FriendItemKind, ListedPerson } from '../lib/friendSections'
import { STATUS_LABEL } from '../lib/presenceStatus'
import { usePresenceStore } from '../store/presenceStore'
import { FriendRow, type RowAction } from './FriendRow'

/** O que os botões e o toque fazem. Precisa ser sempre o mesmo objeto: é o que deixa as outras linhas quietas. */
export interface FriendHandlers {
  open?: (person: ListedPerson) => void
  message: (person: ListedPerson) => void
  more: (person: ListedPerson) => void
  accept: (person: ListedPerson) => void
  decline: (person: ListedPerson) => void
  cancel: (person: ListedPerson) => void
  unblock: (person: ListedPerson) => void
}

/** A linha de cada tipo: o texto embaixo do nome (os do desktop) e os botões. */
const ROWS: Record<FriendItemKind, { subtitle?: string; actions: (person: ListedPerson, on: FriendHandlers) => RowAction[] }> = {
  friend: {
    actions: (p, on) => [
      { label: 'Mensagem', icon: 'chatbubble', onPress: () => on.message(p) },
      { label: 'Mais opções de', icon: 'ellipsis-vertical', onPress: () => on.more(p) }
    ]
  },
  incoming: {
    subtitle: 'Pedido de amizade recebido',
    actions: (p, on) => [
      ...(on.open ? [{ label: 'Ver perfil', icon: 'person' as const, onPress: () => on.open?.(p) }] : []),
      { label: 'Aceitar', icon: 'checkmark', tone: 'accept', onPress: () => on.accept(p) },
      { label: 'Recusar', icon: 'close', tone: 'danger', onPress: () => on.decline(p) }
    ]
  },
  outgoing: {
    subtitle: 'Pedido de amizade enviado',
    actions: (p, on) => [
      ...(on.open ? [{ label: 'Ver perfil', icon: 'person' as const, onPress: () => on.open?.(p) }] : []),
      { label: 'Cancelar pedido', icon: 'close', tone: 'danger', onPress: () => on.cancel(p) }
    ]
  },
  blocked: {
    subtitle: 'Bloqueado',
    actions: (p, on) => [{ label: 'Desbloquear', onPress: () => on.unblock(p) }]
  }
}

/** Uma linha da tela de Amigos. Lê sozinha o status da pessoa: mudou um, redesenha uma linha. */
export const FriendItemRow = memo(function FriendItemRow({ item, on }: { item: FriendItem; on: FriendHandlers }) {
  const { kind, person } = item
  const presence = usePresenceStore((s) => (kind === 'friend' ? (s.statuses[person.id] ?? 'offline') : undefined))
  const { subtitle, actions } = ROWS[kind]
  const { open } = on
  return (
    <FriendRow
      name={person.display_name}
      userId={person.id}
      nameStyle={person.name_style}
      avatarUri={person.avatar_url}
      decorationUrl={person.avatar_decoration_url}
      subtitle={presence ? STATUS_LABEL[presence] : subtitle}
      activityUserId={presence ? person.id : undefined}
      presence={presence}
      onPress={open && (() => open(person))}
      actions={actions(person, on)}
    />
  )
})
