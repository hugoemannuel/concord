import { useCallback, useEffect, useRef, useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { newUuid } from '../../../shared/lib/uuid'
import type { PickedFile } from '../../chat/lib/attachments'
import { uploadProposalImage, type ProposalImage } from '../api/proposals'
import { proposalImageError } from '../lib/proposalErrors'
import { pickImageFiles, proposalImageSrc } from '../lib/proposals'

/** Imagem do formulário: já salva na proposta, enviada (pendente) ou subindo. */
export interface ImageDraft {
  key: string
  /** Id no servidor; nulo enquanto sobe ou se o envio falhou. */
  id: string | null
  previewUrl: string
  /** 0..1 enquanto sobe. */
  progress: number
  error?: string
}

const saved = (img: ProposalImage): ImageDraft => ({ key: img.id, id: img.id, previewUrl: proposalImageSrc(img.url), progress: 1 })

/**
 * Imagens de uma proposta em edição: sobe cada arquivo assim que é escolhido (fica pendente no servidor até
 * salvar) e guarda a ordem. `initial` são as imagens que o card já tem. Porte do desktop.
 */
export function useProposalImages(initial: ProposalImage[] = []) {
  const [drafts, setDrafts] = useState<ImageDraft[]>(() => initial.map(saved))
  const count = useRef(drafts.length)
  const uploads = useRef(new Map<string, AbortController>())

  // Ao fechar: cancela o que ainda sobe.
  useEffect(() => {
    const live = uploads.current
    return () => live.forEach((c) => c.abort())
  }, [])

  const patch = useCallback((key: string, change: Partial<ImageDraft>) => {
    setDrafts((list) => list.map((d) => (d.key === key ? { ...d, ...change } : d)))
  }, [])

  const upload = useCallback(
    async (key: string, file: PickedFile): Promise<void> => {
      const controller = new AbortController()
      uploads.current.set(key, controller)
      try {
        const img = await uploadProposalImage(file, { signal: controller.signal, onProgress: (progress) => patch(key, { progress }) })
        patch(key, { id: img.id, progress: 1 })
      } catch (err) {
        if (!controller.signal.aborted) patch(key, { error: proposalImageError(err) })
      } finally {
        uploads.current.delete(key)
      }
    },
    [patch]
  )

  const add = useCallback(
    (files: PickedFile[]): void => {
      const { accepted, errors } = pickImageFiles(count.current, files)
      if (errors.length > 0) showToast(errors.join('\n'), 'error')
      count.current += accepted.length
      const fresh = accepted.map((file) => ({ file, key: newUuid() }))
      setDrafts((list) => [...list, ...fresh.map(({ file, key }) => ({ key, id: null, previewUrl: file.uri, progress: 0 }))])
      fresh.forEach(({ file, key }) => void upload(key, file))
    },
    [upload]
  )

  const remove = useCallback((key: string): void => {
    uploads.current.get(key)?.abort()
    count.current -= 1
    setDrafts((list) => list.filter((d) => d.key !== key))
  }, [])

  return {
    drafts,
    uploading: drafts.some((d) => d.id === null && !d.error),
    /** Ids prontos, na ordem de exibição. */
    ids: drafts.flatMap((d) => (d.id ? [d.id] : [])),
    add,
    remove
  }
}
