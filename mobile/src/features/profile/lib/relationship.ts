// Cópia adaptada do desktop (profile/lib/profileRelationship.ts e cardFriendship.ts).
import type { Friend, PendingRequest } from '../../friends/api/friends'
import type { ProfileData } from './profileTypes'

/** Vínculo de quem vê com a pessoa (backend: internal/relationship). */
export type ProfileRelationship = NonNullable<ProfileData['relationship']>

/** Onde a pessoa está nas minhas listas de amigos. */
export type FriendRelation = 'friend' | 'incoming' | 'outgoing' | 'blocked' | 'none'

interface FriendLists {
  friends: Friend[]
  pending: PendingRequest[]
  blocked: Friend[]
}

export function relationOf(userId: string, { friends, pending, blocked }: FriendLists): FriendRelation {
  if (friends.some((f) => f.id === userId)) return 'friend'
  if (blocked.some((b) => b.id === userId)) return 'blocked'
  return pending.find((p) => p.user_id === userId)?.direction ?? 'none'
}

/** Botão de amizade do cartão: o texto e o estado pela relação comigo. */
export interface FriendButton {
  label: string
  /** Pedido que chegou: o botão aceita. */
  incoming: boolean
  /** Pedido já enviado: o botão fica desabilitado. */
  pending: boolean
}

const LABELS: Partial<Record<FriendRelation, string>> = { outgoing: 'Pedido enviado', incoming: 'Aceitar pedido' }

/** Sem o @, já amigos ou bloqueado: sem botão. */
export function friendButtonOf(relation: FriendRelation, hasUsername: boolean): FriendButton | null {
  if (!hasUsername || relation === 'friend' || relation === 'blocked') return null
  return { label: LABELS[relation] ?? 'Adicionar amigo', incoming: relation === 'incoming', pending: relation === 'outgoing' }
}

/** Sem vínculo (nem amizade nem servidor em comum): o cartão fica sem os atalhos de mensagem e amizade. */
export const isStranger = (relationship: ProfileRelationship | undefined): boolean => relationship === 'none'

/**
 * Dá para mandar mensagem direta: quem só divide o servidor oficial comigo, só depois de aceitar a amizade.
 * O dono dele (official_owner) recebe mensagem de qualquer pessoa.
 */
export const canMessage = (link: ProfileRelationship | undefined, relation: FriendRelation): boolean =>
  relation === 'friend' || (link !== 'official_server' && link !== 'none')

/** Dá para ligar: a conversa com o dono do servidor oficial é aberta a todos, mas a ligação é só de amigos. */
export const canCall = (link: ProfileRelationship | undefined, relation: FriendRelation): boolean =>
  canMessage(link, relation) && (relation === 'friend' || link !== 'official_owner')
