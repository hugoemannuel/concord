import { useEffect, useState } from 'react'

/** Endereço local da imagem escolhida ("" = nenhuma); solta o anterior ao trocar. */
export function useImagePreview(file: File | null): string {
  const [url, setUrl] = useState('')
  useEffect(() => {
    if (!file) {
      setUrl('')
      return
    }
    const next = URL.createObjectURL(file)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [file])
  return url
}
