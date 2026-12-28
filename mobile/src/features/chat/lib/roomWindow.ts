import { MESSAGE_LIMIT, type Message } from '../api/messages'
import { applyMessageEvent, belongsTo, type EventTarget } from './messageEvents'
import { mergeMessages } from './messageList'

export type LoadStatus = 'loading' | 'ready' | 'error'

/**
 * O pedaço do histórico que a tela tem carregado, da mais nova para a mais antiga. Quase sempre termina na mensagem
 * mais nova; `detached` é a exceção: a pessoa pulou para uma mensagem antiga (ou ficou muito tempo fora lendo o
 * passado) e ainda há mensagens mais novas no servidor.
 */
export interface RoomWindow {
  messages: Message[]
  status: LoadStatus
  /** Há mais antigas para buscar. */
  hasMore: boolean
  /** Há mais novas no servidor que não estão aqui: mensagem ao vivo não entra (faria um buraco), só conta. */
  detached: boolean
  /** Quantas chegaram enquanto a janela estava no passado. */
  missed: number
}

export const EMPTY_WINDOW: RoomWindow = { messages: [], status: 'loading', hasMore: true, detached: false, missed: 0 }

const isFull = (page: Message[]): boolean => page.length >= MESSAGE_LIMIT

/** Abriu a sala ou voltou ao presente: a página mais nova no lugar de tudo. */
export function presentWindow(page: Message[]): RoomWindow {
  return { messages: mergeMessages([], page), status: 'ready', hasMore: isFull(page), detached: false, missed: 0 }
}

/** Pulou para uma mensagem antiga: só as que estão em volta dela. */
export function aroundWindow(page: Message[]): RoomWindow {
  return { messages: mergeMessages([], page), status: 'ready', hasMore: true, detached: true, missed: 0 }
}

/** Página mais antiga, ao rolar para cima. */
export function withOlder(win: RoomWindow, page: Message[]): RoomWindow {
  return { ...win, messages: mergeMessages(win.messages, page), hasMore: isFull(page) }
}

/** Página mais nova, ao descer de volta. Veio curta: chegou ao presente. */
export function withNewer(win: RoomWindow, page: Message[]): RoomWindow {
  const messages = mergeMessages(win.messages, page)
  return isFull(page) ? { ...win, messages } : { ...win, messages, detached: false, missed: 0 }
}

/** As que o servidor não devolveu dentro do trecho da página: foram apagadas enquanto eu estava fora. */
function withoutDeleted(current: Message[], page: Message[]): Message[] {
  const kept = new Set(page.map((m) => m.id))
  const [newest, oldest] = [page[0].created_at, page[page.length - 1].created_at]
  return current.filter((m) => kept.has(m.id) || m.created_at > newest || m.created_at < oldest)
}

/**
 * A conexão voltou e veio a página mais nova. Encostando no que já havia, junta. Se passou mais de uma página, juntar
 * deixaria um buraco escondido no meio: quem estava no fim vê as novas; quem lia o passado continua onde está.
 */
export function afterReconnect(win: RoomWindow, page: Message[], atEnd: boolean): RoomWindow {
  if (win.detached || page.length === 0) return win
  if (win.messages.length === 0) return presentWindow(page)
  const known = new Set(win.messages.map((m) => m.id))
  const gap = isFull(page) && !page.some((m) => known.has(m.id))
  if (gap) return atEnd ? presentWindow(page) : { ...win, detached: true, missed: page.length }
  const sorted = mergeMessages([], page)
  return { ...win, status: 'ready', messages: mergeMessages(withoutDeleted(win.messages, sorted), sorted) }
}

type LiveEvent = { type: string; payload: unknown }

const createdIn = (event: LiveEvent, target: EventTarget): Message | null => {
  const message = event.type === 'message:create' ? (event.payload as { message?: Message } | null)?.message : undefined
  return message && belongsTo(target, message) ? message : null
}

/** Um evento ao vivo na janela; o mesmo objeto quando nada muda. */
export function withLiveEvent(win: RoomWindow, event: LiveEvent, target: EventTarget, meId: string | null): RoomWindow {
  if (win.detached && createdIn(event, target)) return { ...win, missed: win.missed + 1 }
  const messages = applyMessageEvent(win.messages, event, target, meId)
  return messages && messages !== win.messages ? { ...win, messages } : win
}
