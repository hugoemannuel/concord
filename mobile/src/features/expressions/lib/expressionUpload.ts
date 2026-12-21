import { ApiError } from '../../../shared/api/client'

// Adaptado do desktop: emojis/lib/emojiUpload.ts e chat/lib/stickerUpload.ts (as regras e os textos aprovados do
// envio). No app o arquivo vem da galeria (uri, tipo e tamanho), não de um File. Mudou lá, mude aqui.

export const MAX_EMOJIS_PER_SERVER = 250
export const MAX_EMOJI_BYTES = 256 * 1024
export const MAX_STICKER_BYTES = 1024 * 1024
export const MAX_STICKER_NAME_LEN = 32

export const ERROR_TOO_LARGE = 'Arquivo grande demais (máx. 256 KB).'
export const ERROR_FORMAT = 'Só imagens PNG, JPEG, WEBP, AVIF ou GIF.'
export const ERROR_NAME = 'O nome precisa ter de 2 a 32 letras, números ou _.'
export const ERROR_GENERIC = 'Não foi possível enviar o emoji.'

const EMOJI_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/avif', 'image/gif'])
const STICKER_TYPES = new Set(['image/png', 'image/webp', 'image/gif'])
const NAME_RE = /^[A-Za-z0-9_]{2,32}$/

/** A imagem escolhida na galeria. */
export interface PickedImage {
  uri: string
  name: string
  mimeType: string
  /** Bytes (a galeria nem sempre informa). */
  size?: number
}

/** Erros do servidor que já são texto aprovado (backend/internal/emoji/model.go). */
const SERVER_ERRORS = new Set([
  ERROR_NAME,
  ERROR_TOO_LARGE,
  ERROR_FORMAT,
  'Já existe um emoji com esse nome neste servidor.',
  `Este servidor já tem ${MAX_EMOJIS_PER_SERVER} emojis.`,
  'Você não tem permissão para adicionar emojis neste servidor.'
])

/** Mensagem para quem envia o emoji: só texto aprovado (erros técnicos viram a genérica). */
export function uploadErrorMessage(err: unknown): string {
  const message = err instanceof Error ? err.message : ''
  if (SERVER_ERRORS.has(message)) return message
  const status = err instanceof ApiError ? err.status : undefined
  if (status === 413) return ERROR_TOO_LARGE
  if (status === 415) return ERROR_FORMAT
  return ERROR_GENERIC
}

export function emojiNameError(name: string): string | null {
  return NAME_RE.test(name) ? null : ERROR_NAME
}

/** Sugestão de nome a partir do arquivo: "Gato Feliz!.png" → "gato_feliz". */
export function emojiNameFromFile(filename: string): string {
  return filename
    .replace(/\.[^/.]+$/, '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32)
}

/** Erro do arquivo escolhido para emoji, ou null se dá para enviar. */
export function emojiFileError(file: PickedImage): string | null {
  if (!EMOJI_TYPES.has(file.mimeType)) return ERROR_FORMAT
  if (file.size !== undefined && file.size > MAX_EMOJI_BYTES) return ERROR_TOO_LARGE
  return null
}

/** Erro do arquivo escolhido para figurinha, ou null. */
export function stickerFileError(file: PickedImage): string | null {
  if (file.size !== undefined && file.size > MAX_STICKER_BYTES) return 'A imagem deve ter no máximo 1 MB.'
  if (!STICKER_TYPES.has(file.mimeType)) return 'Apenas imagens PNG, WebP ou GIF são suportadas.'
  return null
}

/** Por que a figurinha ainda não pode ser enviada (null: pode). */
export function stickerFormError(file: PickedImage | null, name: string): string | null {
  const trimmed = name.trim()
  if (!file) return 'Selecione uma imagem para a figurinha.'
  if (!trimmed) return 'Dê um nome para a figurinha.'
  if (trimmed.length > MAX_STICKER_NAME_LEN) return `O nome pode ter no máximo ${MAX_STICKER_NAME_LEN} caracteres.`
  return null
}

/** Nome sugerido da figurinha: o do arquivo, sem extensão. */
export const stickerNameFromFile = (filename: string): string => filename.replace(/\.[^/.]+$/, '').slice(0, MAX_STICKER_NAME_LEN)
