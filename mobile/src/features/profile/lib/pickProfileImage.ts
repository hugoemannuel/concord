import * as ImagePicker from 'expo-image-picker'
import type { UploadFile } from '../../../shared/api/upload'
import type { ProfileMediaKind } from '../api/profileImages'
import { useCropStore } from '../store/cropStore'
import { imageFileError } from './profileValidation'

const GIF = 'image/gif'
const FAILED = 'Não foi possível abrir essa imagem.'

type Picked = { file: UploadFile } | { error: string } | null

/** Sem a edição do sistema: ela devolve imagem parada, e um GIF perderia a animação. O recorte é o do app. */
async function choose(kind: ProfileMediaKind): Promise<Picked> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 1 })
  const asset = result.canceled ? undefined : result.assets[0]
  if (!asset) return null
  const mimeType = asset.mimeType ?? 'image/jpeg'
  // Foto parada sai do recorte sempre pequena; só o GIF pode seguir inteiro, então só ele tem limite aqui.
  const error = imageFileError({ type: mimeType, size: mimeType === GIF ? (asset.fileSize ?? 0) : 0 })
  if (error) return { error }
  const file = await useCropStore.getState().open({ kind, file: { uri: asset.uri, name: asset.fileName ?? kind, mimeType } })
  return file && { file }
}

/** Abre a galeria e o "Editar imagem": o arquivo recortado, o motivo de não servir, ou null se a pessoa desistiu. */
export function pickProfileImage(kind: ProfileMediaKind): Promise<Picked> {
  return choose(kind).catch(() => ({ error: FAILED }))
}
