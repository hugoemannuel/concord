import { errorMessage } from '../../../shared/lib/errorMessage'
import { shrinkImage } from '../../appearance/lib/themeImageFile'
import { MAX_STICKER_BYTES, MAX_STICKER_NAME_LEN } from '../api/stickers'

export const STICKER_ACCEPT = 'image/png,image/jpeg,image/webp,image/gif'
/** Teto da foto JPG, que é reduzida antes de enviar. */
const MAX_PHOTO_BYTES = 20 * 1024 * 1024
/** Maior lado da foto reduzida: sobra até em tela densa. */
const PHOTO_SIDE = 512

export interface PickedSticker {
  error: string | null
  file: File | null
  /** Nome sugerido (mantém o que a pessoa já digitou). */
  name: string
}

const isPhoto = (file: File): boolean => file.type === 'image/jpeg'

/** O motivo de recusar o arquivo; null = serve. */
function stickerFileError(file: File): string | null {
  if (!STICKER_ACCEPT.split(',').includes(file.type)) {
    return 'Apenas imagens PNG, JPG, WebP ou GIF são suportadas.'
  }
  if (isPhoto(file)) return file.size > MAX_PHOTO_BYTES ? 'A foto é grande demais (máx. 20 MB).' : null
  return file.size > MAX_STICKER_BYTES ? 'A imagem deve ter no máximo 1 MB.' : null
}

/**
 * Imagem escolhida em "Nova figurinha": aceita ou explica por que não; sem arquivo, null (nada muda).
 * A foto JPG passa fácil de 1 MB e traz onde foi tirada: vai sempre redesenhada, menor.
 */
export async function pickStickerFile(selected: File | undefined, currentName: string): Promise<PickedSticker | null> {
  if (!selected) return null
  const error = stickerFileError(selected)
  if (error) return { error, file: null, name: currentName }
  const suggested = selected.name.replace(/\.[^/.]+$/, '').slice(0, MAX_STICKER_NAME_LEN)
  try {
    const file = isPhoto(selected)
      ? new File([await shrinkImage(selected, PHOTO_SIDE, PHOTO_SIDE)], selected.name, { type: 'image/jpeg' })
      : selected
    return { error: null, file, name: currentName || suggested }
  } catch {
    return { error: 'Não foi possível ler a imagem.', file: null, name: currentName }
  }
}

/** O que o formulário "Nova figurinha" faz com o resultado do envio. */
export interface StickerSubmitUi {
  setSubmitting: (submitting: boolean) => void
  setError: (message: string | null) => void
  success: (message: string) => void
  /** Enviou: limpa e fecha o modal. */
  done: () => void
}

/** Por que a figurinha ainda não pode ser enviada (null: pode). */
function stickerFormError(file: File | null, trimmedName: string): string | null {
  if (!file) return 'Selecione uma imagem para a figurinha.'
  if (!trimmedName) return 'Dê um nome para a figurinha.'
  if (trimmedName.length > MAX_STICKER_NAME_LEN) {
    return `O nome pode ter no máximo ${MAX_STICKER_NAME_LEN} caracteres.`
  }
  return null
}

/** Envia a figurinha: confere imagem e nome, envia e avisa (ou mostra o erro no formulário). */
export async function submitSticker(
  file: File | null,
  name: string,
  upload: (name: string, file: File, filename: string) => Promise<unknown>,
  ui: StickerSubmitUi
): Promise<void> {
  const trimmedName = name.trim()
  const invalid = stickerFormError(file, trimmedName)
  if (invalid || !file) {
    ui.setError(invalid)
    return
  }

  ui.setSubmitting(true)
  ui.setError(null)
  try {
    await upload(trimmedName, file, file.name)
    ui.success('Figurinha adicionada com sucesso!')
    ui.done()
  } catch (err) {
    ui.setError(errorMessage(err, 'Não foi possível enviar a figurinha.'))
  } finally {
    ui.setSubmitting(false)
  }
}
