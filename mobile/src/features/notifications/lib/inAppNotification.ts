import type { Message } from '../../chat/api/messages'
import type { Nicknames } from '../../personalNotes/lib/friendNames'
import type { Topic } from '../../topics/api/topics'
import { followsTopic } from '../../topics/lib/topicArrival'
import type { ActiveRoom } from '../../chat/lib/unreadCounts'

export interface InAppNotification {
  title: string
  body: string
  /** Mesmo formato do `data` do push (notificationRoute): o toque abre a conversa ou o canal. */
  data: Record<string, unknown>
}

const MAX_BODY = 140
const NO_TEXT = 'Enviou um anexo'
// Mesma regra de token do push (backend/internal/push/mentions.go): o "@" abre a palavra (não vale em e-mail) e o
// nick é a palavra inteira: letra (com acento), número, "_" ou "-" logo depois continuam a palavra, então
// "@equipe-de-suporte" não cita "equipe".
const MENTION = /(?:^|[\s(\[{,;:!?"'])@([a-z0-9_]{3,32})(?![\p{L}\p{N}_-])/giu

/** O texto cita a pessoa (@usuário), como o push decide. */
function mentions(content: string, username: string): boolean {
  const me = username.toLowerCase()
  for (const m of content.matchAll(MENTION)) {
    if (m[1].toLowerCase() === me) return true
  }
  return false
}

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** O texto sem os "@handle" dos cargos pingados: ali é o cargo, não a pessoa de mesmo nick. */
function withoutRoleHandles(message: Message): string {
  let text = message.content
  for (const role of message.mention_roles ?? []) {
    text = text.replace(new RegExp(`@${escapeRegExp(role.handle)}(?![\\p{L}\\p{N}_-])`, 'giu'), ' ')
  }
  return text
}

/**
 * A mensagem de canal me alcança? Pelo @usuário, pelo @all que o servidor liberou (mention_everyone; @here não,
 * como o push) ou por um cargo meu (mention_roles).
 */
function reachesMe(message: Message, username: string, myRoleIds: readonly string[]): boolean {
  if (message.mention_everyone === 'all') return true
  if (message.mention_roles?.some((r) => myRoleIds.includes(r.id))) return true
  // O bot pediu para não avisar ninguém (allowed_mentions): o "@nick" do texto não chama.
  return !message.suppress_mentions && mentions(withoutRoleHandles(message), username)
}

/** Canal 18+: o aviso só diz que chegou mensagem, sem o texto nem o título do tópico (como o push). */
function withoutAdultContent(n: InAppNotification, author: string): InAppNotification {
  const topic = Boolean(n.data.parent_id)
  return {
    title: topic ? `${author} em um canal 18+` : n.title,
    body: 'Nova mensagem em um canal 18+',
    data: topic ? { ...n.data, name: 'Canal 18+' } : n.data
  }
}

const bodyOf = (content: string): string => (content.trim() === '' ? NO_TEXT : content.slice(0, MAX_BODY))

const isOpen = (active: ActiveRoom | null, kind: ActiveRoom['kind'], id: string): boolean => active?.kind === kind && active.id === id

const dmNotification = (message: Message, conversationId: string, title: string): InAppNotification => ({
  title,
  body: bodyOf(message.content),
  data: { type: 'dm', conversation_id: conversationId, name: title, in_app: true }
})

/** Em tópico, como o push: o nome dele no título e o canal pai, para o voltar. */
function channelNotification(message: Message, channelId: string, serverId: string, title: string, topic?: Topic): InAppNotification {
  const body = bodyOf(message.content)
  const data = { type: 'mention', channel_id: channelId, server_id: serverId, name: '', in_app: true }
  if (!topic) return { title, body, data }
  return { title: `${title} em ${topic.name}`, body, data: { ...data, name: topic.name, parent_id: topic.parent_id } }
}

/**
 * Com o app aberto o servidor não manda push (ele só vai para o celular com o app fechado): o próprio app avisa
 * de DM e de menção, como o Discord, fora da conversa que está aberta na tela. Devolve null quando não avisa.
 */
export function inAppNotificationFor(
  payload: { message?: Message; server_id?: string; age_restricted?: boolean },
  me: { id: string; username: string },
  active: ActiveRoom | null,
  /** Os meus cargos no servidor da mensagem (myRolesStore). */
  myRoleIds: readonly string[] = [],
  /** O tópico da mensagem, se ela é de um: quem participa é avisado de tudo. */
  topic?: Topic,
  /** Os apelidos que dei a amigos: valem na DM e no grupo, não em canal nem tópico. */
  nicknames: Nicknames = {}
): InAppNotification | null {
  const message = payload.message
  if (!message || message.author_id === me.id || message.system_kind) return null
  const title = message.author?.display_name || message.author?.username || 'Mensagem'
  if (message.conversation_id) {
    return isOpen(active, 'conversation', message.conversation_id) ? null : dmNotification(message, message.conversation_id, nicknames[message.author_id] || title)
  }
  if (!message.channel_id || isOpen(active, 'channel', message.channel_id)) return null
  if (!followsTopic(topic, message) && !reachesMe(message, me.username, myRoleIds)) return null
  const notification = channelNotification(message, message.channel_id, payload.server_id ?? '', title, topic)
  return payload.age_restricted ? withoutAdultContent(notification, title) : notification
}
