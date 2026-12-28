import type { MessageReminder } from '../../agenda/api/agenda'
import { originTitle } from '../../agenda/lib/agendaAlerts'
import { messagePreview } from '../../chat/lib/messagePreview'
import { friendName, type Nicknames } from '../../personalNotes/lib/friendNames'
import type { MessageFavorite } from '../api/messageFavorites'

/** Sem acesso à conversa: só dá para tirar da lista. */
export const isUnavailable = (f: MessageFavorite): boolean => Boolean(f.unavailable) || !f.message

/** De onde é: "#geral · Salinha", a pessoa ou o grupo. */
export const favoriteOrigin = (f: MessageFavorite, nicknames?: Nicknames): string => originTitle(Boolean(f.message?.channel_id), f.origin ?? {}, nicknames)

/** Em DM e grupo o autor aparece pelo apelido de amigo; em canal, pelo nome de sempre. */
export function favoriteAuthor({ message }: MessageFavorite, nicknames?: Nicknames): string {
  return friendName({ id: message?.author_id ?? '', ...message?.author }, message?.channel_id ? undefined : nicknames)
}

const plain = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** As que têm todas as palavras buscadas no texto, em quem escreveu ou no lugar (sem acento nem maiúscula). */
export function filterFavorites(items: MessageFavorite[], query: string, nicknames?: Nicknames): MessageFavorite[] {
  const words = plain(query).split(/\s+/).filter(Boolean)
  if (words.length === 0) return items
  return items.filter((f) => {
    if (isUnavailable(f)) return false
    const text = plain(`${favoriteOrigin(f, nicknames)} ${favoriteAuthor(f, nicknames)} ${messagePreview(f.message!)}`)
    return words.every((word) => text.includes(word))
  })
}

/** A favorita abre pelo mesmo caminho do lembrete (o canal, o tópico com o canal embaixo ou a conversa). */
export const asReminder = (f: MessageFavorite): MessageReminder => ({ id: '', remind_at: '', state: 'ok', message: f.message, origin: f.origin })
