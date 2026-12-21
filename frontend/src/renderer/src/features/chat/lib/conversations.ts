import type { ConversationOtherUser, ConversationSummary } from '../api/conversations'
import { friendName, type Nicknames } from '../../personalNotes/lib/friendNames'
import { isRecord, keepWithId } from '../../../shared/lib/listGuards'

type ConversationLike = Pick<ConversationSummary, 'id' | 'type' | 'name'> & {
  members?: ConversationOtherUser[]
  other_user?: ConversationOtherUser
}

/** Participantes tirando você. */
export function otherMembers(
  conv: ConversationLike,
  meId: string | undefined
): ConversationOtherUser[] {
  return (conv.members ?? []).filter((m) => m.id !== meId)
}

/**
 * Nome mostrado na lista e no topo: o do grupo, ou (sem nome) os nomes dos
 * outros participantes, como no Discord. Na DM 1:1, o nome da pessoa. Quem tem
 * apelido em `nicknames` (os que dei a amigos) aparece por ele.
 */
export function conversationTitle(
  conv: ConversationLike,
  meId: string | undefined,
  nicknames?: Nicknames
): string {
  if (conv.type !== 'group') {
    const other = conv.other_user ?? otherMembers(conv, meId)[0]
    return other ? friendName(other, nicknames) : 'Mensagem direta'
  }
  const name = typeof conv.name === 'string' ? conv.name.trim() : ''
  if (name) return name
  const others = otherMembers(conv, meId)
  return others.length > 0 ? others.map((m) => friendName(m, nicknames)).join(', ') : 'Grupo sem nome'
}

/** Quantos nomes cabem no título curto de um grupo sem nome. */
const SHORT_TITLE_NAMES = 4

/**
 * O título na tela do grupo: sem nome e com muita gente (até 25), os primeiros
 * e quantos faltam, para o campo de mensagem não crescer com a lista de nomes.
 */
export function shortConversationTitle(
  conv: ConversationLike,
  meId: string | undefined,
  nicknames?: Nicknames
): string {
  const others = otherMembers(conv, meId)
  if (conv.name?.trim() || others.length <= SHORT_TITLE_NAMES) return conversationTitle(conv, meId, nicknames)
  const shown = others.slice(0, SHORT_TITLE_NAMES - 1).map((m) => friendName(m, nicknames)).join(', ')
  return `${shown} e mais ${others.length - SHORT_TITLE_NAMES + 1}`
}

/** Rota da conversa: DM 1:1 pelo id da pessoa; grupo pelo id da conversa. */
export function conversationRoute(conv: ConversationLike, meId: string | undefined): string {
  if (conv.type === 'group') return `/dm/c/${conv.id}`
  const other = conv.other_user ?? otherMembers(conv, meId)[0]
  return other ? `/dm/${other.id}` : `/dm/c/${conv.id}`
}

/**
 * Lista de conversas do servidor no formato que as telas esperam: linhas sem
 * id somem, members sempre é lista (só com quem tem id), other_user sem id
 * vira undefined e a DM 1:1 sem ninguém do outro lado ainda aparece (cai no
 * ícone/rota da conversa em vez de quebrar).
 */
export function sanitizeConversations(raw: unknown): ConversationSummary[] {
  return keepWithId<Record<string, unknown>>(raw, 'id', 'conversations').map((c) => {
    const other = c.other_user
    return {
      ...c,
      type: c.type === 'group' ? 'group' : 'dm',
      name: typeof c.name === 'string' ? c.name : '',
      members: keepWithId<ConversationOtherUser>(c.members, 'id', 'conversations.members'),
      other_user:
        isRecord(other) && typeof other.id === 'string' && other.id
          ? (other as unknown as ConversationOtherUser)
          : undefined,
      unread_count: typeof c.unread_count === 'number' ? c.unread_count : 0
    } as ConversationSummary
  })
}

/** Título do aviso para tirar alguém do grupo; vazio enquanto ninguém está escolhido. */
export function removeMemberTitle(
  member: { id: string; display_name?: string; username?: string } | null,
  nicknames?: Nicknames
): string {
  return member ? `Remover ${friendName(member, nicknames)} do grupo` : ''
}
