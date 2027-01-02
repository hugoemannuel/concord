import { useCallback, useEffect, useRef, useState } from 'react'
import { uploadAttachment } from '../api/attachments'
import { acceptFiles, type AcceptMode, type DraftAttachment, type ReplaceDraft } from '../lib/attachments'
import { newDraft, uploadDraft, type DraftUploader } from '../lib/draftUpload'
import { showToast } from '../../../shared/store/toastStore'

export type { DraftUploader }

/**
 * Anexos do campo de envio: cada arquivo começa a subir assim que entra.
 * Remover, limpar, trocar de sala ou sair cancelam o que ainda está subindo
 * (nada vai parar na sala nova) e liberam as prévias blob:. accept: 'any' no
 * chat (qualquer arquivo), 'media' nos comentários de propostas.
 */
export function useAttachmentDraft(
  room: string,
  upload: DraftUploader = uploadAttachment,
  accept: AcceptMode = 'media'
): {
  drafts: DraftAttachment[]
  addFiles: (files: File[]) => void
  /** Põe a foto editada no lugar do arquivo (o anexo continua o mesmo) e sobe de novo. */
  replace: ReplaceDraft
  remove: (localId: string) => void
  clear: () => void
} {
  const [drafts, setDrafts] = useState<DraftAttachment[]>([])
  const [draftRoom, setDraftRoom] = useState(room)
  const uploads = useRef(new Map<string, AbortController>())
  const previews = useRef(new Map<string, string>())
  // Quais há no rascunho agora (addFiles pode ser chamado de novo antes do
  // próximo render).
  const ids = useRef(new Set<string>())

  if (draftRoom !== room) {
    setDraftRoom(room)
    setDrafts([])
  }

  const release = useCallback((localId: string) => {
    uploads.current.get(localId)?.abort()
    uploads.current.delete(localId)
    const url = previews.current.get(localId)
    if (url) URL.revokeObjectURL(url)
    previews.current.delete(localId)
  }, [])

  const releaseAll = useCallback(() => {
    for (const id of [...uploads.current.keys(), ...previews.current.keys()]) release(id)
    ids.current.clear()
  }, [release])

  useEffect(() => releaseAll, [room, releaseAll])

  const update = useCallback((localId: string, patch: Partial<DraftAttachment>) => {
    setDrafts((ds) => ds.map((d) => (d.localId === localId ? { ...d, ...patch } : d)))
  }, [])

  const start = useCallback(
    (draft: DraftAttachment) => {
      const { localId } = draft
      const controller = new AbortController()
      uploads.current.set(localId, controller)
      void uploadDraft(draft, {
        room,
        upload,
        accept,
        signal: controller.signal,
        update: (patch) => update(localId, patch),
        notify: showToast.error
      }).finally(() => {
        if (uploads.current.get(localId) === controller) uploads.current.delete(localId)
      })
    },
    [room, update, upload, accept]
  )

  /** Guarda a prévia (blob:) para liberar quando o anexo sair ou for trocado. */
  const keepPreview = useCallback(({ localId, previewUrl }: DraftAttachment) => {
    if (previewUrl) previews.current.set(localId, previewUrl)
  }, [])

  const addFiles = useCallback(
    (files: File[]) => {
      const { accepted, errors } = acceptFiles(ids.current.size, files, accept)
      errors.forEach((msg) => showToast.error(msg))
      const added = accepted.map(({ file, kind }) => newDraft(file, kind))
      added.forEach(keepPreview)
      added.forEach((d) => ids.current.add(d.localId))
      setDrafts((ds) => [...ds, ...added])
      added.forEach(start)
    },
    [start, accept, keepPreview]
  )

  const replace = useCallback<ReplaceDraft>(
    (localId, { file, edit }) => {
      // Trocou de sala ou removeu o anexo com o editor aberto: não há mais o que trocar.
      if (!ids.current.has(localId)) return
      release(localId)
      const fresh: DraftAttachment = { ...newDraft(file, 'image'), localId, edit }
      keepPreview(fresh)
      setDrafts((ds) => ds.map((d) => (d.localId === localId ? fresh : d)))
      start(fresh)
    },
    [release, keepPreview, start]
  )

  const remove = useCallback(
    (localId: string) => {
      release(localId)
      ids.current.delete(localId)
      setDrafts((ds) => ds.filter((d) => d.localId !== localId))
    },
    [release]
  )

  const clear = useCallback(() => {
    releaseAll()
    setDrafts([])
  }, [releaseAll])

  return { drafts, addFiles, replace, remove, clear }
}
