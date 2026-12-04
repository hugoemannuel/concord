import { request } from '../../../shared/api/client'

// Porte enxuto do api/messages do desktop: só o que o chat de texto usa nesta fatia.
export interface MessageAuthor {
  id: string
  username: string
  display_name: string
  avatar_url?: string | null
}

export type AttachmentKind = 'image' | 'video' | 'audio'

export interface Attachment {
  id: string
  kind: AttachmentKind
  content_type: string
  filename: string
  size_bytes: number
  width?: number | null
  height?: number | null
  duration_ms?: number | null
}

export interface MessageSticker {
  id: string
  server_id: string
  name: string
  content_type: string
}

export interface GifMetadata {
  width?: number
  height?: number
  preview_url?: string
}

/** De onde veio a mensagem encaminhada (cópia do desktop: features/chat/api/messages). */
export interface ForwardedFrom {
  message_id: string
  author_id: string
  author_name: string
  author_username?: string
  channel_id?: string | null
  channel_name?: string
  server_name?: string
  conversation_id?: string | null
  created_at: string
}

/** A mensagem respondida, resumida (o servidor manda junto). */
export type MentionEveryone = 'all' | 'here'

/** Cargo que a mensagem pingou, com o handle escrito no texto. */
export interface RoleMention {
  id: string
  handle: string
}

export interface ReplyPreview {
  id: string
  author_id: string
  author?: MessageAuthor
  content: string
}

/** Uma reação: o emoji (ou :nome: de emoji do servidor), quantos e quem reagiu. */
export interface ReactionSummary {
  emoji: string
  count: number
  user_ids: string[]
}

export interface Message {
  id: string
  author_id: string
  author?: MessageAuthor
  channel_id?: string | null
  conversation_id?: string | null
  reply_to_id?: string | null
  /** Resumo da respondida; ausente com reply_to_id = a original foi excluída. */
  reply_to?: ReplyPreview | null
  reactions?: ReactionSummary[] | null
  content: string
  /** Mensagem do próprio servidor (o Maestro escreve como "music" e "music_commands"). */
  system_kind?: string | null
  /** "all"/"here" quando o servidor liberou o @all/@here; ausente = não pinga, mesmo com o texto. */
  mention_everyone?: MentionEveryone | null
  /** Cargos que a mensagem pingou, com o handle escrito no texto; ausente = nenhum. */
  mention_roles?: RoleMention[] | null
  attachments?: Attachment[] | null
  sticker_id?: string | null
  sticker?: MessageSticker | null
  /** Figurinha apagada na origem: sobrou o nome, para mostrar :nome:. */
  deleted_sticker_name?: string | null
  gif_url?: string | null
  gif_metadata?: GifMetadata | null
  created_at: string
  /** Quando o autor editou o texto pela última vez; ausente = nunca editada. */
  edited_at?: string | null
  /** O autor tirou as prévias de link desta mensagem. */
  embeds_suppressed?: boolean
  /** Quando foi fixada no canal; ausente = não fixada. */
  pinned_at?: string | null
  /** Mensagem encaminhada: de onde ela veio (o conteúdo é o da original). */
  forwarded_from?: ForwardedFrom | null
}

export const MESSAGE_LIMIT = 50

export function listChannelMessages(channelId: string, before?: string): Promise<Message[]> {
  const query = new URLSearchParams({ limit: String(MESSAGE_LIMIT) })
  if (before) query.set('before', before)
  return request<Message[]>(`/channels/${channelId}/messages?${query.toString()}`)
}

/** GIF ou figurinha enviados no lugar (ou junto) do texto. */
export interface ExtraMessageData {
  /** Anexos já enviados (ids devolvidos pelo upload). */
  attachmentIds?: string[]
  stickerId?: string | null
  gifUrl?: string | null
  gifMetadata?: GifMetadata | null
  /** Responde a esta mensagem. */
  replyToId?: string | null
  /** Cargos que a mensagem menciona (o servidor valida quem pode pingar). */
  mentionRoleIds?: string[]
}

const extraBody = (extra?: ExtraMessageData) => ({
  ...(extra?.attachmentIds?.length ? { attachment_ids: extra.attachmentIds } : {}),
  ...(extra?.stickerId ? { sticker_id: extra.stickerId } : {}),
  ...(extra?.gifUrl ? { gif_url: extra.gifUrl } : {}),
  ...(extra?.gifMetadata ? { gif_metadata: extra.gifMetadata } : {}),
  ...(extra?.replyToId ? { reply_to_id: extra.replyToId } : {}),
  ...(extra?.mentionRoleIds?.length ? { mention_role_ids: extra.mentionRoleIds } : {})
})

/** Resposta a um comando do bot (ex.: "/play"): o servidor trata o comando e não cria mensagem. */
export interface CommandAck {
  command: true
}

export const isCommandAck = (sent: Message | CommandAck): sent is CommandAck => 'command' in sent

export function sendChannelMessage(channelId: string, content: string, extra?: ExtraMessageData): Promise<Message | CommandAck> {
  return request<Message | CommandAck>(`/channels/${channelId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content, attachment_ids: [], ...extraBody(extra) })
  })
}

export function listConversationMessages(conversationId: string, before?: string): Promise<Message[]> {
  const query = new URLSearchParams({ limit: String(MESSAGE_LIMIT) })
  if (before) query.set('before', before)
  return request<Message[]>(`/conversations/${conversationId}/messages?${query.toString()}`)
}

export function sendConversationMessage(conversationId: string, content: string, extra?: ExtraMessageData): Promise<Message> {
  return request<Message>(`/conversations/${conversationId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content, attachment_ids: [], ...extraBody(extra) })
  })
}
