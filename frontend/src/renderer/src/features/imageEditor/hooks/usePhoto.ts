import { useEffect, useState } from 'react'
import { useObjectUrl } from '../../../shared/hooks/useObjectUrl'
import { openPhoto, UNREADABLE, type Photo } from '../lib/photo'

/** Abre a foto do editor; `failed` traz o aviso de que ela não abre. */
export function usePhoto(file: File): { photo: Photo | null; failed: string | null } {
  const url = useObjectUrl(file)
  const [photo, setPhoto] = useState<Photo | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  useEffect(() => {
    if (!url) return
    let alive = true
    openPhoto(file, url).then(
      (opened) => alive && setPhoto(opened),
      () => alive && setFailed(UNREADABLE)
    )
    return () => {
      alive = false
    }
  }, [file, url])
  return { photo, failed }
}
