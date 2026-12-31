import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '../../../shared/api/client'
import type { Attachment } from '../api/messages'
import { uploadAttachment, type UploadOptions } from '../api/upload'
import { acceptFiles, MAX_ATTACHMENT_BYTES, uploadErrorMessage, type DraftAttachment, type PickedFile, type ReplaceDraft } from '../lib/attachments'

export type DraftUploader = (room: string, file: PickedFile, opts?: UploadOptions) => Promise<Attachment>

let nextLocalId = 0

/**
 * Anexos do campo de envio: cada arquivo começa a subir assim que entra. Remover, trocar de sala ou
 * sair cancelam o que ainda está subindo (nada vai parar na sala nova). Igual ao hook do desktop.
 */
export function useAttachmentDraft(room: string, upload: DraftUploader = uploadAttachment, maxBytes = MAX_ATTACHMENT_BYTES) {
  const [drafts, setDrafts] = useState<DraftAttachment[]>([])
  const [errors, setErrors] = useState<string[]>([])
  const uploads = useRef(new Map<string, AbortController>())
  // Quais há no rascunho agora (addFiles pode ser chamado de novo antes do próximo render).
  const ids = useRef(new Set<string>())

  const releaseAll = useCallback(() => {
    uploads.current.forEach((c) => c.abort())
    uploads.current.clear()
    ids.current.clear()
  }, [])

  // Trocar de sala (ou sair da tela) cancela os envios e zera o rascunho.
  useEffect(() => {
    setDrafts([])
    setErrors([])
    return releaseAll
  }, [room, releaseAll])

  const update = useCallback((localId: string, patch: Partial<DraftAttachment>) => {
    setDrafts((ds) => ds.map((d) => (d.localId === localId ? { ...d, ...patch } : d)))
  }, [])

  const start = useCallback(
    async (draft: DraftAttachment) => {
      const controller = new AbortController()
      uploads.current.set(draft.localId, controller)
      try {
        const attachment = await upload(room, draft.file, { signal: controller.signal, onProgress: (progress) => !controller.signal.aborted && update(draft.localId, { progress }) })
        if (!controller.signal.aborted) update(draft.localId, { status: 'done', progress: 1, attachment })
      } catch (err) {
        if (controller.signal.aborted) return
        const { status, code } = err instanceof ApiError ? err : { status: 0, code: undefined }
        const error = uploadErrorMessage(status, code, maxBytes)
        update(draft.localId, { status: 'error', error })
        setErrors((e) => [...e, `"${draft.file.name}": ${error}`])
      } finally {
        if (uploads.current.get(draft.localId) === controller) uploads.current.delete(draft.localId)
      }
    },
    [room, update, upload, maxBytes]
  )

  const addFiles = useCallback(
    (files: PickedFile[]) => {
      const { accepted, errors: rejected } = acceptFiles(ids.current.size, files, maxBytes)
      setErrors(rejected)
      if (accepted.length === 0) return
      const added: DraftAttachment[] = accepted.map(({ file, kind }) => ({ localId: `d${nextLocalId++}`, file, kind, status: 'uploading', progress: 0 }))
      added.forEach((d) => ids.current.add(d.localId))
      setDrafts((ds) => [...ds, ...added])
      added.forEach((d) => void start(d))
    },
    [start, maxBytes]
  )

  /** Tira o anexo (e cancela, se ainda estava subindo). O de outra sala, que já saiu, não mexe na conta. */
  const remove = useCallback((localId: string) => {
    uploads.current.get(localId)?.abort()
    uploads.current.delete(localId)
    if (ids.current.delete(localId)) setDrafts((ds) => ds.filter((d) => d.localId !== localId))
  }, [])

  /** Põe a foto editada no lugar do arquivo (o anexo continua o mesmo) e sobe de novo. */
  const replace = useCallback<ReplaceDraft>(
    (localId, { file, edit }) => {
      // Trocou de sala ou tirou o anexo com o editor aberto: não há mais o que trocar.
      if (!ids.current.has(localId)) return
      uploads.current.get(localId)?.abort()
      const fresh: DraftAttachment = { localId, file, edit, kind: 'image', status: 'uploading', progress: 0 }
      setDrafts((ds) => ds.map((d) => (d.localId === localId ? fresh : d)))
      void start(fresh)
    },
    [start]
  )

  /** Sobe de novo o que falhou. */
  const retry = useCallback(
    (draft: DraftAttachment) => {
      update(draft.localId, { status: 'uploading', progress: 0, error: undefined })
      setErrors([])
      void start(draft)
    },
    [start, update]
  )

  return { drafts, errors, addFiles, replace, remove, retry }
}
