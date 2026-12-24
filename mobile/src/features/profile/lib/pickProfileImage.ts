import * as ImagePicker from 'expo-image-picker'
import type { UploadFile } from '../../../shared/api/upload'
import type { ProfileMediaKind } from '../api/profileImages'
import { imageFileError } from './profileValidation'

// Proporção do recorte do seletor do sistema (o desktop tem um recorte próprio; o do GIF animado fica para depois).
const ASPECT: Record<ProfileMediaKind, [number, number]> = { avatar: [1, 1], banner: [3, 1], nameplate: [5, 1] }

/** Abre a galeria com recorte: o arquivo, o motivo de ele não servir, ou null se a pessoa desistiu. */
export async function pickProfileImage(kind: ProfileMediaKind): Promise<{ file: UploadFile } | { error: string } | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: ASPECT[kind], quality: 1 })
  const asset = result.canceled ? undefined : result.assets[0]
  if (!asset) return null
  const file = { uri: asset.uri, name: asset.fileName ?? `${kind}.jpg`, mimeType: asset.mimeType ?? 'image/jpeg' }
  const error = imageFileError({ type: file.mimeType, size: asset.fileSize ?? 0 })
  return error ? { error } : { file }
}
