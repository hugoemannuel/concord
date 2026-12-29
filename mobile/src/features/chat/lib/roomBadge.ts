import { unreadLabel } from './unreadCounts'

/** Selo vermelho de um canal, tópico ou servidor: quantas e o que o leitor de tela diz. */
export interface RoomBadge {
  count: number
  label: string
}

const mentionLabel = (count: number): string => (count === 1 ? '1 menção' : `${count} menções`)

/** Menção ganha das não lidas; silenciado só mostra menção (o channelBadge do desktop). Sem nada novo, sem selo. */
export function roomBadge(mentions: number, unread: number, muted: boolean): RoomBadge | null {
  if (mentions > 0) return { count: mentions, label: mentionLabel(mentions) }
  return unread > 0 && !muted ? { count: unread, label: unreadLabel(unread) } : null
}
