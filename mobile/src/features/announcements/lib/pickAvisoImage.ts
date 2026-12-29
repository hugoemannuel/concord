import * as ImagePicker from 'expo-image-picker'
import type { UploadFile } from '../../../shared/api/upload'
import { fileTooLarge } from '../../../shared/lib/fileTooLarge'
import { MAX_IMAGE_BYTES } from './avisoDraft'

const ACCEPTED = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']

export type AvisoImagePick = { image: UploadFile } | { error: string }

/** Abre a galeria; null se a pessoa desistiu. O servidor confere de novo pelos bytes. */
export async function pickAvisoImage(): Promise<AvisoImagePick | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 })
  const asset = result.canceled ? undefined : result.assets[0]
  if (!asset) return null
  const mimeType = asset.mimeType ?? 'image/jpeg'
  if (!ACCEPTED.includes(mimeType)) return { error: 'Use uma imagem PNG, JPEG, WEBP ou GIF.' }
  if ((asset.fileSize ?? 0) > MAX_IMAGE_BYTES) return { error: fileTooLarge(MAX_IMAGE_BYTES, 'essa imagem', asset.fileSize) }
  return { image: { uri: asset.uri, name: asset.fileName ?? 'aviso.jpg', mimeType } }
}
