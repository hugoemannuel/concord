import { useEffect, useState } from 'react'
import type { PickedFile } from '../../chat/lib/attachments'
import { openPhoto, type Photo } from '../lib/photo'

/** Abre a foto do editor; `failed` traz o motivo de ela não abrir. */
export function usePhoto(file: PickedFile): { photo: Photo | null; failed: string | null } {
  const [photo, setPhoto] = useState<Photo | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    openPhoto(file).then(
      (opened) => alive && setPhoto(opened),
      (err: Error) => alive && setFailed(err.message)
    )
    return () => {
      alive = false
    }
  }, [file])
  return { photo, failed }
}
