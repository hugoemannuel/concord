// message:create: a mensagem entra na sala aberta, conta como não lida/menção,
// avisa (DM ou menção) e sobe a DM na lista de conversas.
import type { Message } from '../../api/messages'
import type { ConversationSummary } from '../../api/conversations'
import type { ChatState, RoomKey } from '../chatStore'
import { roomKeyOf, type ChatWsContext, type Payload } from './context'
import { mergeMessages } from '../../lib/messageOrder'
import { messagePreview } from '../../lib/polls'
import { conversationTitle } from '../../lib/conversations'
import { useTypingStore } from '../typingStore'
import { useChatWindowStore } from '../chatWindowStore'
import { useAuthStore } from '../../../auth/store/authStore'
import { useServerStore } from '../../../servers/store/serverStore'
import { useFriendStore } from '../../../friends/store/friendStore'
import { friendNicknames } from '../../../personalNotes/store/friendNicknameStore'
import { useNotifySettingsStore } from '../../../notifications/store/notifySettingsStore'
import { myRoleIdsIn } from '../../../servers/store/myRolesStore'
import {
  mentionKindOf,
  muteDecision,
  type MuteDecision
} from '../../../notifications/lib/notificationMute'
import {
  deliverDesktop,
  mentionNotification,
  messageAlert,
  messageNotification,
  type AppNotification
} from '../../../notifications/lib/notifications'
import { hideAdultContent } from '../../../notifications/lib/adultNotice'
import { notificationPrefs } from '../../../notifications/store/notificationPrefsStore'
import { prefsForStatus, type ChosenStatus } from '../../../friends/lib/presenceStatus'
import { playSound } from '../../../call/lib/sounds'
import { isMaestroQuiet } from '../../../music/lib/music'
import type { Topic } from '../../../topics/api/topics'
import { followsTopic, topicAlert } from '../../../topics/lib/topicArrival'
import { useTopicStore } from '../../../topics/store/topicStore'

const topicOf = (msg: Message): Topic | undefined =>
  msg.channel_id ? useTopicStore.getState().byId[msg.channel_id] : undefined

/** Uma mensagem que chegou, já com a sala e a decisão de silenciar. */
export interface Arrival {
  msg: Message
  room: RoomKey
  serverId: string | null
  /** null = sem regra de silenciar (DM): avisa e conta como sempre. */
  decision: MuteDecision | null
  /** Canal 18+: o aviso não mostra o texto. */
  ageRestricted?: boolean
}

type Counts = Pick<
  ChatState,
  'unreadByRoom' | 'unreadByServer' | 'mentionsByRoom' | 'mentionsByServer'
>

const SILENT: MuteDecision = { notify: false, unread: false, mention: false }

/** A janela (ou a aba, no web) está à vista e com foco. */
const windowFocused = (): boolean => document.visibilityState !== 'hidden' && document.hasFocus()

/** A sala tem um chat aberto: o canal, ou o tópico ao lado dele. */
const isOnScreen = (room: RoomKey, ctx: ChatWsContext): boolean =>
  ctx.isRoomOpen(room) || room === ctx.get().activeRoom

const isBlocked = (userId: string): boolean =>
  useFriendStore.getState().blocked.some((u) => u.id === userId)

const bump = (map: Record<string, number>, key: string): Record<string, number> => ({
  ...map,
  [key]: (map[key] ?? 0) + 1
})

/**
 * Mensagem de canal: silenciar/nível do servidor e do canal decidem o aviso,
 * a contagem de não lidas e o selo de menção. DM não passa por aqui. O canal
 * #musica e o que o Maestro escreve nunca avisam nem contam como não lido.
 * Mensagem de tópico: valem as preferências dele, depois as do canal pai, e quem
 * participa é avisado de toda mensagem.
 */
export function arrivalDecision(msg: Message, serverId: string | null): MuteDecision | null {
  if (isMaestroQuiet(msg, useServerStore.getState().channels)) return SILENT
  const me = useAuthStore.getState().user
  if (!me || !serverId || !msg.channel_id) return null
  const topic = topicOf(msg)
  return muteDecision(
    useNotifySettingsStore.getState().resolve(serverId, msg.channel_id, topic?.parent_id),
    mentionKindOf(msg, me, myRoleIdsIn(serverId)),
    followsTopic(topic, msg)
  )
}

function unreadCounts(state: Counts, a: Arrival, fresh: boolean): Partial<Counts> {
  const unread = fresh && (a.decision?.unread ?? true)
  return {
    unreadByRoom: unread ? bump(state.unreadByRoom, a.room) : state.unreadByRoom,
    unreadByServer:
      unread && a.serverId && a.msg.channel_id
        ? bump(state.unreadByServer, a.serverId)
        : state.unreadByServer
  }
}

function mentionCounts(state: Counts, a: Arrival, fresh: boolean): Partial<Counts> {
  const mention = fresh && !!a.decision?.mention
  return {
    mentionsByRoom: mention ? bump(state.mentionsByRoom, a.room) : state.mentionsByRoom,
    mentionsByServer:
      mention && a.serverId ? bump(state.mentionsByServer, a.serverId) : state.mentionsByServer
  }
}

/**
 * A mensagem entra na lista (só se a sala está aberta) e soma em não lidas e
 * menções, menos nas salas que estão na tela (o canal e o tópico ao lado dele)
 * e nas mensagens dela.
 */
export function withArrivedMessage(
  state: ChatState,
  a: Arrival,
  opts: { open: boolean; viewing: boolean; meId: string | undefined }
): Partial<ChatState> {
  const fresh = !opts.viewing && a.msg.author_id !== opts.meId
  const messagesByRoom = opts.open
    ? {
        ...state.messagesByRoom,
        [a.room]: mergeMessages(state.messagesByRoom[a.room] ?? [], [a.msg])
      }
    : state.messagesByRoom
  return { messagesByRoom, ...unreadCounts(state, a, fresh), ...mentionCounts(state, a, fresh) }
}

/** A DM vai para o topo da lista com a prévia da mensagem nova. */
export function withConversationOnTop(
  conversations: ConversationSummary[],
  msg: Message
): Partial<ChatState> {
  const idx = conversations.findIndex((c) => c.id === msg.conversation_id)
  if (idx === -1) return {}
  const updated = [...conversations]
  const [conv] = updated.splice(idx, 1)
  updated.unshift({
    ...conv,
    last_message: {
      id: msg.id,
      author_id: msg.author_id,
      content: messagePreview(msg),
      created_at: msg.created_at
    }
  })
  return { conversations: updated }
}

/** O aviso da mensagem: DM (com o nome do grupo) ou menção num canal. */
function arrivalNotification(
  a: Arrival,
  me: { id: string; username: string; status?: ChosenStatus },
  conversations: ConversationSummary[]
): AppNotification | null {
  const conv = a.msg.conversation_id
    ? conversations.find((c) => c.id === a.msg.conversation_id)
    : undefined
  // Na DM e no grupo valem os apelidos que dei; em canal e tópico, os do servidor.
  const friends = friendNicknames()
  const nicknames = a.serverId ? useServerStore.getState().nicknames?.[a.serverId] : undefined
  const group = conv?.type === 'group' ? { name: conversationTitle(conv, me.id, friends) } : undefined
  const direct = messageNotification(a.msg, me.id, group, friends)
  if (direct) return direct
  const mention = mentionNotification(
    a.msg,
    { id: me.id, username: me.username, status: me.status, roleIds: myRoleIdsIn(a.serverId) },
    a.serverId,
    nicknames
  )
  const topic = a.msg.author_id === me.id ? undefined : topicOf(a.msg)
  return topic ? topicAlert(topic, a.msg, mention, nicknames) : mention
}

/** Notificação do sistema, barra de tarefas e som ("Não perturbe" silencia tudo). */
function deliverAlert(
  notification: AppNotification,
  status: ChosenStatus | undefined,
  viewingRoom: boolean
): void {
  const prefs = prefsForStatus(notificationPrefs(), status)
  const alert = messageAlert(notification, { focused: windowFocused(), viewingRoom }, prefs)
  if (!alert) return
  deliverDesktop(alert.payload)
  if (alert.sound) playSound(alert.sound)
}

/**
 * DM recebida ou menção a você num canal (inclusive @all/@here liberados pelo
 * backend no mention_everyone): notificação do sistema, aviso na barra de
 * tarefas e som, conforme Configurações → Notificações. Chega mesmo com a
 * conversa fechada (canal pela sala do servidor, DM pela sala user:<eu>) e
 * avisa sempre, menos para quem está lendo essa conversa com a janela em foco
 * (messageAlert). A mesma mensagem chega pela sala do canal e do servidor:
 * avisa uma vez.
 */
function notifyArrival(a: Arrival, ctx: ChatWsContext): void {
  const me = useAuthStore.getState().user
  if (!me || isBlocked(a.msg.author_id) || !ctx.claimNotification(a.msg.id)) return
  const notification = hideAdultContent(
    arrivalNotification(a, me, ctx.get().conversations),
    a.ageRestricted === true
  )
  if (!notification || !(a.decision?.notify ?? true)) return
  deliverAlert(notification, me.status, isOnScreen(a.room, ctx))
}

/** A DM sobe na lista; conversa que ainda não está nela faz reler a lista. */
function bumpConversation(msg: Message, ctx: ChatWsContext): void {
  if (!msg.conversation_id) return
  if (!ctx.get().conversations.some((c) => c.id === msg.conversation_id)) {
    void ctx.get().fetchConversations()
    return
  }
  ctx.set((state) => withConversationOnTop(state.conversations, msg))
}

/** Lendo a DM com a janela em foco: já marca como lida. */
function markReadIfViewing(a: Arrival, ctx: ChatWsContext): void {
  const id = a.msg.conversation_id
  if (id && isOnScreen(a.room, ctx) && windowFocused()) ctx.markReadSoon(id, a.msg.id)
}

export function handleMessageCreate(payload: Payload, ctx: ChatWsContext): void {
  const msg = payload.message as Message
  const room = roomKeyOf(msg.channel_id, msg.conversation_id)
  if (room.endsWith(':')) return
  const serverId = (payload.server_id as string) || null
  useTypingStore.getState().messageArrived(room, msg.author_id)
  if (msg.channel_id) useTopicStore.getState().touch(msg.channel_id, msg.created_at)
  const arrival: Arrival = {
    msg,
    room,
    serverId,
    decision: arrivalDecision(msg, serverId),
    ageRestricted: payload.age_restricted === true
  }
  ctx.settleEcho(room, msg)
  const meId = useAuthStore.getState().user?.id
  const detached = useChatWindowStore.getState().isDetached(room)
  if (detached && msg.author_id !== meId) useChatWindowStore.getState().noteLiveMessage(room)
  const viewing = isOnScreen(room, ctx)
  ctx.set((state) =>
    withArrivedMessage(state, arrival, { open: ctx.isRoomOpen(room) && !detached, viewing, meId })
  )
  markReadIfViewing(arrival, ctx)
  notifyArrival(arrival, ctx)
  bumpConversation(msg, ctx)
}
