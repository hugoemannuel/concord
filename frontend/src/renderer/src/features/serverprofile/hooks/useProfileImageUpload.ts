import { useState } from 'react'
import type { UploadedImage } from '../api/serverProfile'
import type { ArtUse } from '../lib/bannerImageFile'
import { uploadPicked } from '../lib/draftRequests'

/** Envia a imagem escolhida e entrega a URL e se anima; quem grava é o salvar. */
export function useProfileImageUpload(
  serverId: string,
  use: ArtUse,
  onDone: (image: UploadedImage) => void
): { busy: boolean; pick: (file: File | undefined) => Promise<void> } {
  const [busy, setBusy] = useState(false)
  const pick = async (file: File | undefined): Promise<void> => {
    if (!file) return
    setBusy(true)
    const image = await uploadPicked(serverId, file, use)
    setBusy(false)
    if (image) onDone(image)
  }
  return { busy, pick }
}
