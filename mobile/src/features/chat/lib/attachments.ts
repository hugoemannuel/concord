import type { EditRequest, EditResult } from '../../imageEditor/store/imageEditorStore'
import type { Attachment, AttachmentKind } from '../api/messages'

/**
 * Tamanho da caixa de uma imagem/vídeo na conversa: cabe em max mantendo a
 * proporção e nunca aumenta. Reservado antes de carregar para a lista não pular.
 * Mesma regra do desktop; o máximo cai para a largura da tela no celular.
 */
export function fitMedia(
  width?: number | null,
  height?: number | null,
  max = { width: 400, height: 300 }
): { width: number; height: number } {
  if (!width || !height || width <= 0 || height <= 0) return { width: max.width, height: Math.round((max.width * 9) / 16) }
  const scale = Math.min(1, max.width / width, max.height / height)
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

/** Caixa do GIF: lado maior até 300, proporção mantida (como o desktop). */
export function fitGif(width?: number, height?: number): { width: number; height: number } | null {
  if (!width || !height) return null
  const ratio = width / height
  if (ratio > 1) {
    const w = Math.min(width, 300)
    return { width: w, height: Math.round(w / ratio) }
  }
  const h = Math.min(height, 300)
  return { width: Math.round(h * ratio), height: h }
}

const decimal = (value: number): string => String(Math.round(value * 10) / 10).replace('.', ',')

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${decimal(bytes / 1024)} KB`
  return `${decimal(bytes / (1024 * 1024))} MB`
}

export function mediaFileUrl(apiBaseUrl: string, attachmentId: string, token: string): string {
  return `${apiBaseUrl}/media/${attachmentId}?token=${encodeURIComponent(token)}`
}

export function stickerFileUrl(apiBaseUrl: string, stickerId: string, token?: string | null): string {
  const query = token ? `?token=${encodeURIComponent(token)}` : ''
  return `${apiBaseUrl}/stickers/${encodeURIComponent(stickerId)}/file${query}`
}

/** Tipo MIME sem parâmetros e em minúsculas ("image/png; x=1" → "image/png"). */
export function baseMime(contentType: string): string {
  return contentType.split(';')[0].trim().toLowerCase()
}

/** Arquivo genérico que o servidor detectou como texto (UTF-8): tem prévia. */
export function isTextFile(attachment: Pick<Attachment, 'kind' | 'content_type'>): boolean {
  return attachment.kind === 'file' && baseMime(attachment.content_type) === 'text/plain'
}

/** Formatos copiáveis. GIF fica de fora: a cópia perderia a animação. */
const COPYABLE_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp']

export function canCopyImage(contentType: string): boolean {
  return COPYABLE_IMAGE_TYPES.includes(baseMime(contentType))
}

/** Anexos da mensagem por lugar na tela: imagens lado a lado; vídeos, áudios e arquivos um por linha. */
export function groupAttachments<T extends Pick<Attachment, 'kind'>>(attachments: T[]): Record<'images' | 'videos' | 'audios' | 'files', T[]> {
  const of = (kind: AttachmentKind): T[] => attachments.filter((a) => a.kind === kind)
  return { images: of('image'), videos: of('video'), audios: of('audio'), files: of('file') }
}

// Limites iguais aos do backend (internal/platform/media e internal/message).
export const MAX_ATTACHMENT_BYTES = 100 * 1024 * 1024
/** Acima disto o servidor trata o anexo como grande (docs/adr/0162-anexos-de-ate-100-mb.md). */
export const LARGE_FILE_BYTES = 25 * 1024 * 1024
export const MAX_ATTACHMENTS_PER_MESSAGE = 10

/** Um arquivo escolhido no aparelho (galeria, câmera ou seletor de arquivos). */
export interface PickedFile {
  uri: string
  name: string
  /** Tipo MIME; vazio quando o sistema não informa (acontece com .m4a). */
  mimeType: string
  size: number
  width?: number
  height?: number
  duration_ms?: number
}

const KIND_BY_MIME: Record<string, AttachmentKind> = {
  'image/png': 'image',
  'image/jpeg': 'image',
  'image/webp': 'image',
  'image/gif': 'image',
  'video/mp4': 'video',
  'video/webm': 'video',
  'audio/mpeg': 'audio',
  'audio/mp3': 'audio',
  'audio/ogg': 'audio',
  'audio/wav': 'audio',
  'audio/x-wav': 'audio',
  'audio/wave': 'audio',
  'audio/mp4': 'audio',
  'audio/x-m4a': 'audio',
  'audio/m4a': 'audio',
  'audio/webm': 'audio'
}

// Só quando o sistema não informa o tipo.
const KIND_BY_EXTENSION: Record<string, AttachmentKind> = {
  png: 'image', jpg: 'image', jpeg: 'image', webp: 'image', gif: 'image',
  mp4: 'video', webm: 'video', mp3: 'audio', ogg: 'audio', wav: 'audio', m4a: 'audio'
}

/** Foto, vídeo e áudio tocam no chat; o resto (pdf, zip, código...) vai como arquivo para baixar. */
function kindOf(file: Pick<PickedFile, 'name' | 'mimeType'>): AttachmentKind {
  const mime = file.mimeType.split(';')[0].trim().toLowerCase()
  if (KIND_BY_MIME[mime]) return KIND_BY_MIME[mime]
  const ext = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase() : ''
  return KIND_BY_EXTENSION[ext] ?? 'file'
}

/** maxBytes: o limite do campo (o comentário de proposta é público e continua em 25 MB). */
export function classifyFile(file: PickedFile, maxBytes = MAX_ATTACHMENT_BYTES): { ok: true; kind: AttachmentKind } | { ok: false; error: string } {
  if (file.size <= 0) return { ok: false, error: `"${file.name}" está vazio.` }
  if (file.size > maxBytes) return { ok: false, error: `"${file.name}" tem mais de ${formatBytes(maxBytes)}.` }
  const kind = kindOf(file)
  // Imagem grande vai como arquivo para baixar, igual no servidor: a conversa abre toda imagem sozinha.
  return { ok: true, kind: kind === 'image' && file.size > LARGE_FILE_BYTES ? 'file' : kind }
}

/** Separa o que pode entrar no rascunho (que já tem currentCount anexos). */
export function acceptFiles(currentCount: number, files: PickedFile[], maxBytes = MAX_ATTACHMENT_BYTES): { accepted: { file: PickedFile; kind: AttachmentKind }[]; errors: string[] } {
  const accepted: { file: PickedFile; kind: AttachmentKind }[] = []
  const errors: string[] = []
  let overLimit = false
  for (const file of files) {
    const result = classifyFile(file, maxBytes)
    if (!result.ok) {
      errors.push(result.error)
      continue
    }
    if (currentCount + accepted.length >= MAX_ATTACHMENTS_PER_MESSAGE) {
      overLimit = true
      continue
    }
    accepted.push({ file, kind: result.kind })
  }
  if (overLimit) errors.push(`Máximo de ${MAX_ATTACHMENTS_PER_MESSAGE} arquivos por mensagem.`)
  return { accepted, errors }
}

/** Recusas só do arquivo grande, pelo código que o servidor manda. */
const LARGE_FILE_ERRORS: Record<string, string> = {
  large_uploads_paused: 'O servidor está com pouco espaço. Por enquanto, só arquivos de até 25 MB.',
  large_upload_limit: 'Você já enviou 20 arquivos grandes em 24 horas. Envie um de até 25 MB ou tente mais tarde.'
}

/** code: o que o servidor mandou junto; maxBytes: o limite do campo. */
export function uploadErrorMessage(status: number, code = '', maxBytes = MAX_ATTACHMENT_BYTES): string {
  if (LARGE_FILE_ERRORS[code]) return LARGE_FILE_ERRORS[code]
  switch (status) {
    case 0:
      return 'A conexão caiu durante o envio. Tente de novo.'
    case 413:
      return `Arquivo maior que ${formatBytes(maxBytes)}.`
    case 415:
      return 'Tipo de arquivo não aceito.'
    case 507:
      return 'Servidor sem espaço para novos arquivos.'
    case 403:
      return 'Você não pode enviar arquivos aqui.'
    default:
      return 'Falha ao enviar o arquivo.'
  }
}

/** Um arquivo no campo de envio, subindo ou já no servidor. */
export interface DraftAttachment {
  localId: string
  file: PickedFile
  kind: AttachmentKind
  status: 'uploading' | 'done' | 'error'
  progress: number
  attachment?: Attachment
  error?: string
  /** Foto editada antes de enviar: o original e a edição, para continuar mexendo. */
  edit?: EditRequest
}

/** Troca o arquivo do anexo pelo que saiu do editor de foto. */
export type ReplaceDraft = (localId: string, result: EditResult) => void

type DraftLike = Pick<DraftAttachment, 'status' | 'attachment'>

export function draftStatus(drafts: DraftLike[]): { readyIds: string[]; uploading: boolean; failed: boolean } {
  const readyIds: string[] = []
  let uploading = false
  let failed = false
  for (const d of drafts) {
    if (d.status === 'uploading') uploading = true
    else if (d.status === 'error') failed = true
    else if (d.attachment) readyIds.push(d.attachment.id)
  }
  return { readyIds, uploading, failed }
}

/** Dá para enviar: nada subindo nem com erro, e há texto ou anexo pronto. */
export function canSubmit(text: string, drafts: DraftLike[]): boolean {
  const { readyIds, uploading, failed } = draftStatus(drafts)
  if (uploading || failed) return false
  return text.trim().length > 0 || readyIds.length > 0
}

/** "0:07", "1:05", "1:02:03" (igual ao desktop). */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = String(total % 60).padStart(2, '0')
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, '0')}:${seconds}`
  return `${minutes}:${seconds}`
}

/** Duração (s) para o tocador: a do arquivo quando é conhecida; senão a salva no envio. */
export function playableDuration(playerSeconds: number, durationMs?: number | null): number | null {
  if (Number.isFinite(playerSeconds) && playerSeconds > 0) return playerSeconds
  if (durationMs && durationMs > 0) return durationMs / 1000
  return null
}
