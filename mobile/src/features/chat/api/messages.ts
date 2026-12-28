import { request } from '../../../shared/api/client'
import type { CosmeticLook } from '../../../shared/lib/cosmetics'
import type { NameStyle } from '../../profile/lib/nameStyle'
import type { RichMessageFields } from '../../botMessages/lib/types'
import { sendTTSMessage, ttsTextOf } from '../../tts/api/tts'

// Porte enxuto do api/messages do desktop: só o que o chat de texto usa nesta fatia.
export interface MessageAuthor extends CosmeticLook {
  id: string
  username: string
  display_name: string
  avatar_url?: string | null
  is_bot?: boolean
  /** Letra, efeito e cores que a pessoa escolheu para o nome. */
  name_style?: Partial<NameStyle> | null
}

/** `file`: qualquer outro arquivo (PDF, zip, texto…), que aparece como cartão. */
export type AttachmentKind = 'image' | 'video' | 'audio' | 'file'

export interface Attachment {
  id: string
  kind: AttachmentKind
  content_type: string
  filename: string
  size_bytes: number
  width?: number | null
  height?: number | null
  duration_ms?: number | null
  /** Anexo de comentário de proposta: arquivo público, aberto sem token. */
  url?: string | null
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
export interface PollAnswer {
  answer_id: number
  text: string
  emoji?: string | null
  image_url?: string | null
  count: number
  me_voted: boolean
}

export interface Poll {
  question: string
  answers: PollAnswer[]
  allow_multiselect: boolean
  expires_at: string
  ended_at?: string | null
  total_voters: number
}

export interface PollAnswerInput {
  text: string
  emoji?: string
  image_url?: string
}

export interface CreatePollInput {
  question: string
  answers: PollAnswerInput[]
  duration_hours: number
  allow_multiselect: boolean
}

/** Foto/vídeo de visualização única (nunca vem em attachments). */
export interface ViewOnceMedia {
  id: string
  kind: 'image' | 'video'
  gone: boolean
  viewer_ids: string[]
  /** Quem podia abrir (fixado no envio): quem entrou no grupo depois não está aqui. */
  recipient_ids: string[]
  recipient_count: number
}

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
  /** Quem, dentre user_ids, mandou como super reação (ausente = ninguém). */
  super_user_ids?: string[]
}

/** Convite para a call de um canal de voz, postado na DM (o cartão com "Abrir"). */
export interface CallInvite {
  call_id: string
  channel_id: string
  server_id?: string | null
  /** Nomes na hora do convite (a validade vem do estado da call). */
  channel_name?: string
  server_name?: string
}

/** O cartão do tópico na mensagem que o abriu. */
export interface MessageTopic {
  id: string
  name: string
  message_count: number
  last_activity_at: string
  archived: boolean
  locked: boolean
}

/** `RichMessageFields`: embeds, botões e o que mais só mensagem de bot ou webhook tem. */
export interface Message extends RichMessageFields {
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
  poll?: Poll | null
  /** Quando a mensagem some (conversa com mensagens temporárias); ausente = não expira. */
  expires_at?: string | null
  view_once?: ViewOnceMedia | null
  call_invite?: CallInvite | null
  /** O autor tirou as prévias de link desta mensagem. */
  embeds_suppressed?: boolean
  /** Quando foi fixada no canal; ausente = não fixada. */
  pinned_at?: string | null
  /** Mensagem encaminhada: de onde ela veio (o conteúdo é o da original). */
  forwarded_from?: ForwardedFrom | null
  /** O tópico que esta mensagem abriu (não vem no message:update). */
  topic?: MessageTopic
}

export const MESSAGE_LIMIT = 50

/** "channel:<id>" ou "conversation:<id>" → o começo das rotas da sala. */
export function roomPath(room: string): string {
  const [kind, id] = room.split(':')
  return kind === 'channel' ? `/channels/${id}` : `/conversations/${id}`
}

/** Que pedaço do histórico: antes de uma mensagem, depois dela ou em volta dela. Sem nada, as mais novas. */
export interface MessageCursor {
  before?: string
  after?: string
  around?: string
}

export type RoomTarget = { kind: 'channel' | 'conversation'; id: string }

const messagesPath = ({ kind, id }: RoomTarget): string => `${roomPath(`${kind}:${id}`)}/messages`

export function listRoomMessages(target: RoomTarget, cursor: MessageCursor = {}): Promise<Message[]> {
  const query = new URLSearchParams({ limit: String(MESSAGE_LIMIT) })
  for (const [key, id] of Object.entries(cursor)) if (id) query.set(key, id)
  return request<Message[]>(`${messagesPath(target)}?${query.toString()}`)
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
  /** O único anexo (foto ou vídeo) só pode ser visto uma vez. */
  viewOnce?: boolean
}

const extraBody = (extra?: ExtraMessageData) => ({
  ...(extra?.attachmentIds?.length ? { attachment_ids: extra.attachmentIds } : {}),
  ...(extra?.stickerId ? { sticker_id: extra.stickerId } : {}),
  ...(extra?.gifUrl ? { gif_url: extra.gifUrl } : {}),
  ...(extra?.gifMetadata ? { gif_metadata: extra.gifMetadata } : {}),
  ...(extra?.replyToId ? { reply_to_id: extra.replyToId } : {}),
  ...(extra?.mentionRoleIds?.length ? { mention_role_ids: extra.mentionRoleIds } : {}),
  ...(extra?.viewOnce ? { view_once: true } : {})
})

/** Resposta a um comando do bot (ex.: "/play"): o servidor trata o comando e não cria mensagem. */
export interface CommandAck {
  command: true
}

export const isCommandAck = (sent: Message | CommandAck): sent is CommandAck => 'command' in sent

export const sendChannelMessage = (channelId: string, content: string, extra?: ExtraMessageData): Promise<Message | CommandAck> =>
  sendRoomMessage({ kind: 'channel', id: channelId }, content, extra)

/** Em conversa não há comando de bot: a resposta é sempre a mensagem. */
export const sendConversationMessage = (conversationId: string, content: string, extra?: ExtraMessageData): Promise<Message> =>
  sendRoomMessage({ kind: 'conversation', id: conversationId }, content, extra) as Promise<Message>

export function sendRoomMessage(target: RoomTarget, content: string, extra?: ExtraMessageData): Promise<Message | CommandAck> {
  const spoken = ttsTextOf(content, extra)
  if (spoken !== null) return sendTTSMessage(roomPath(`${target.kind}:${target.id}`), spoken)
  return request<Message | CommandAck>(messagesPath(target), {
    method: 'POST',
    body: JSON.stringify({ content, attachment_ids: [], ...extraBody(extra) })
  })
}
