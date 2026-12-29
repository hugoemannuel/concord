import * as ImagePicker from 'expo-image-picker'
import { useState } from 'react'
import { uploadThemeImage } from '../api/appThemes'
import { imageFileProblem, shrinkImage } from '../lib/themeImageFile'

const UPLOAD_ERROR = 'Não foi possível enviar a imagem. Tente de novo.'

/** Escolhe a imagem de fundo na galeria, reduz, envia e entrega o endereço; erro vira texto. */
export function useThemeImageUpload(onDone: (url: string) => void): { busy: boolean; error: string | null; pick: () => Promise<void> } {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const pick = async (): Promise<void> => {
    setError(null)
    setBusy(true)
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 })
      const asset = result.canceled ? undefined : result.assets[0]
      if (!asset) return
      const problem = imageFileProblem({ mimeType: asset.mimeType ?? 'image/jpeg', size: asset.fileSize ?? 0 })
      if (problem) setError(problem)
      else onDone(await uploadThemeImage(await shrinkImage(asset.uri)))
    } catch {
      setError(UPLOAD_ERROR)
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, pick }
}
