import type { Message } from '../api/messages'
import { stripMarkdown } from './markdown/stripMarkdown'

type PreviewSource = Pick<Message, 'content'> & Partial<Pick<Message, 'sticker' | 'deleted_sticker_name' | 'gif_url' | 'attachments' | 'poll' | 'view_once'>>

const KIND_LABEL = { image: 'Imagem', video: 'Vídeo', audio: 'Áudio', file: 'Arquivo' } as const

/** Prévia de uma linha da mensagem (resposta, barra "Respondendo a"): o texto sem Markdown ou o que ela leva. */
export function messagePreview(message: PreviewSource): string {
  if (message.poll) return message.poll.question
  if (!message.content && message.view_once) return message.view_once.kind === 'image' ? 'Foto de visualização única' : 'Vídeo de visualização única'
  const text = stripMarkdown(message.content).replace(/\s+/g, ' ').trim()
  if (text) return text
  if (message.sticker) return `Figurinha :${message.sticker.name}:`
  if (message.deleted_sticker_name) return `Figurinha :${message.deleted_sticker_name}:`
  if (message.gif_url) return 'GIF'
  const attachments = message.attachments ?? []
  if (attachments.length > 1) return `${attachments.length} anexos`
  if (attachments.length === 1) return KIND_LABEL[attachments[0].kind] ?? 'Anexo'
  return ''
}
