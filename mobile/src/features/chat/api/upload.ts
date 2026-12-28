import { uploadFile, type UploadOptions } from '../../../shared/api/upload'
import type { PickedFile } from '../lib/attachments'
import type { Attachment } from './messages'

export type { UploadOptions }

const PATHS: Record<string, string> = { channel: '/channels', conversation: '/conversations', forum: '/forums' }

/** `channel:<id>`, `conversation:<id>` ou `forum:<id>` (post que ainda não existe) -> caminho da API. */
export function roomPath(room: string): string {
  const [kind, id] = room.split(':')
  return `${PATHS[kind]}/${id}`
}

/** O que o servidor não descobre sozinho: o tamanho da imagem ou do vídeo e a duração do áudio. */
export function mediaFields(file: PickedFile): Record<string, string> {
  const fields: Record<string, string> = {}
  if (file.width !== undefined) fields.width = String(file.width)
  if (file.height !== undefined) fields.height = String(file.height)
  if (file.duration_ms !== undefined) fields.duration_ms = String(file.duration_ms)
  return fields
}

/** Sobe um arquivo para a sala (fica "pendente" até a mensagem ser criada com o id dele). */
export function uploadAttachment(room: string, file: PickedFile, opts: UploadOptions = {}): Promise<Attachment> {
  return uploadFile<Attachment>(`${roomPath(room)}/attachments`, file, mediaFields(file), opts)
}
