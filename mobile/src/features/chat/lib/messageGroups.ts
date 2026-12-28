import { sameAuthorLook } from '../../botMessages/lib/richMessage'
import type { Message } from '../api/messages'

/** Mensagens da mesma pessoa a menos de 7 min uma da outra formam um bloco (a janela do desktop e do Discord). */
export const GROUP_WINDOW_MS = 7 * 60 * 1000

export interface GroupedMessage {
  message: Message
  /** Mostra avatar, nome e hora (primeira do bloco). */
  showHeader: boolean
  /** Dia (AAAA-MM-DD) quando a mensagem abre um dia novo: a tela desenha o separador. */
  dayLabel: string | null
}

/** Dia civil (AAAA-MM-DD) da data ISO, no fuso do aparelho (ou no pedido). */
export function dayKey(iso: string, timeZone?: string): string {
  const date = new Date(iso)
  if (timeZone) return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Resposta (a mensagem ou a comando) sempre abre bloco: a linha dela vai em cima do nome, como no desktop e no Discord. */
const isReply = (m: Message): boolean => Boolean(m.reply_to_id || m.reply_to || m.interaction)

/** Mensagem do servidor (música, aniversário…) e enquete nunca fazem parte de um bloco. */
const isSpecial = (m: Message): boolean => Boolean(m.system_kind || m.poll)

/** Pouco tempo depois da outra; data inválida ou ordem trocada: na dúvida, mostra o cabeçalho. */
function soonAfter(message: Message, older: Message): boolean {
  const gap = Date.parse(message.created_at) - Date.parse(older.created_at)
  return gap >= 0 && gap < GROUP_WINDOW_MS
}

/** A mesma pessoa, com a mesma cara (webhook troca de nome e foto), logo em seguida. */
const follows = (message: Message, older: Message): boolean => older.author_id === message.author_id && sameAuthorLook(older, message) && soonAfter(message, older)

const joins = (message: Message, older: Message): boolean => !isReply(message) && !isSpecial(message) && !isSpecial(older) && follows(message, older)

const sameItem = (a: GroupedMessage | undefined, b: GroupedMessage): boolean => a?.message === b.message && a.showHeader === b.showHeader && a.dayLabel === b.dayLabel

/** Reaproveita os itens que não mudaram: chegar uma mensagem não redesenha as outras (linhas com `memo`). */
export function reuseGroups(prev: GroupedMessage[], next: GroupedMessage[]): GroupedMessage[] {
  const before = new Map(prev.map((item) => [item.message.id, item]))
  return next.map((item) => {
    const old = before.get(item.message.id)
    return sameItem(old, item) ? old! : item
  })
}

/** Recebe e devolve da mais nova para a mais antiga; o "anterior" é o próximo item. */
export function groupMessages(messages: Message[], timeZone?: string): GroupedMessage[] {
  return messages.map((message, i) => {
    const older = messages[i + 1]
    const day = dayKey(message.created_at, timeZone)
    const newDay = !older || dayKey(older.created_at, timeZone) !== day
    const sameBlock = !!older && !newDay && joins(message, older)
    return { message, showHeader: !sameBlock, dayLabel: newDay ? day : null }
  })
}
