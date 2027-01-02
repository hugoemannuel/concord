import { ApiError } from '../../../shared/api/client'
import type { UploadMeta, UploadOptions } from '../api/attachments'
import type { Attachment, AttachmentKind } from '../api/messages'
import { hasVisualPreview, uploadErrorMessage, type AcceptMode, type DraftAttachment } from './attachments'
import { readMediaMeta } from './readMediaMeta'

/** Como um arquivo sobe: `key` é a sala (ou o que identifica o destino). */
export type DraftUploader = (key: string, file: Blob, meta: UploadMeta, opts?: UploadOptions) => Promise<Attachment>

/** O aviso de um envio que falhou; sem resposta do servidor, a conexão caiu. */
export function uploadFailure(err: unknown, accept: AcceptMode = 'any'): string {
  return err instanceof ApiError ? uploadErrorMessage(err.status, err.code, accept) : uploadErrorMessage(0)
}

/** O cartão de um arquivo que acabou de entrar; foto e vídeo com a prévia (blob:, quem chama libera). */
export function newDraft(file: File, kind: AttachmentKind): DraftAttachment {
  const previewUrl = hasVisualPreview(kind) ? URL.createObjectURL(file) : null
  return { localId: crypto.randomUUID(), file, kind, previewUrl, status: 'uploading', progress: 0 }
}

interface DraftUpload {
  room: string
  upload: DraftUploader
  accept: AcceptMode
  /** Cancelado: nada mais muda no cartão. */
  signal: AbortSignal
  update: (patch: Partial<DraftAttachment>) => void
  notify: (message: string) => void
}

/** Sobe o arquivo do cartão e conta nele o andamento, o anexo pronto ou o erro. */
export async function uploadDraft(draft: DraftAttachment, o: DraftUpload): Promise<void> {
  const update: DraftUpload['update'] = (patch) => {
    if (!o.signal.aborted) o.update(patch)
  }
  try {
    const meta = await readMediaMeta(draft.file, draft.kind)
    if (o.signal.aborted) return
    const attachment = await o.upload(
      o.room,
      draft.file,
      { filename: draft.file.name || 'arquivo', ...meta },
      { signal: o.signal, onProgress: (progress) => update({ progress }) }
    )
    update({ status: 'done', progress: 1, attachment })
  } catch (err) {
    if (o.signal.aborted) return
    const error = uploadFailure(err, o.accept)
    update({ status: 'error', error })
    o.notify(`"${draft.file.name}": ${error}`)
  }
}
