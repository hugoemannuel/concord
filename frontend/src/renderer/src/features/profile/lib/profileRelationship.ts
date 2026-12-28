import type { RelationshipType } from '../../friends/api/friends'
import type { PublicProfile } from '../api/users'

/** Vínculo de quem vê com a pessoa (backend: internal/relationship). */
export type ProfileRelationship = 'self' | 'friend' | 'shared_server' | 'official_server' | 'official_owner' | 'none'

/**
 * Sem vínculo (nem amizade nem servidor em comum): o cartão não mostra o @
 * nem os atalhos de mensagem e amizade. Vale o vínculo do perfil carregado;
 * enquanto ele não chega, o de onde o cartão foi aberto (ranking).
 */
export function isStranger(
  loaded?: ProfileRelationship,
  fromTarget?: ProfileRelationship
): boolean {
  return (loaded ?? fromTarget) === 'none'
}

/**
 * Dá para mandar mensagem direta. Quem só divide o servidor oficial comigo
 * pode receber o pedido de amizade, mas a mensagem só depois do aceite. O dono
 * dele (official_owner) recebe mensagem de qualquer pessoa.
 */
export function canMessage(
  link: ProfileRelationship | undefined,
  relationship: RelationshipType
): boolean {
  return relationship === 'friend' || (link !== 'official_server' && link !== 'none')
}

/**
 * Perfil novo por cima do guardado. O evento user:update vai para todo mundo
 * e não traz vínculo: fica o vínculo de antes e, sem vínculo, sem o @.
 */
export function mergeProfile(prev: PublicProfile | undefined, next: PublicProfile): PublicProfile {
  const relationship = next.relationship ?? prev?.relationship
  if (!relationship) return next
  return { ...next, relationship, username: relationship === 'none' ? '' : next.username }
}
