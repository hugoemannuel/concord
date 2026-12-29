import { File } from 'expo-file-system'
import * as ImagePicker from 'expo-image-picker'
import type { UploadFile } from '../../../shared/api/upload'
import type { ProfileMediaKind } from '../api/profileImages'
import { useCropStore } from '../store/cropStore'
import { imageFileError } from './profileValidation'

const GIF = 'image/gif'
const GIF_HEADER_BYTES = 6
const GIF_EXT = /\.gif(?:[?#]|$)/i
const FAILED = 'Não foi possível abrir essa imagem.'

type Picked = { file: UploadFile } | { error: string } | null

function isGifHeader(head: Uint8Array): boolean {
  if (head.length < GIF_HEADER_BYTES) return false
  const signature = String.fromCharCode(...head.slice(0, GIF_HEADER_BYTES))
  return signature === 'GIF87a' || signature === 'GIF89a'
}

function readIsGif(uri: string): boolean {
  try {
    const handle = new File(uri).open()
    try {
      return isGifHeader(handle.readBytesSync(GIF_HEADER_BYTES))
    } finally {
      handle.close()
    }
  } catch {
    return false
  }
}

const hasGifExtension = (asset: ImagePicker.ImagePickerAsset): boolean =>
  GIF_EXT.test(asset.fileName ?? '') || GIF_EXT.test(asset.uri)

/** O seletor do Android pode omitir ou errar o mimeType; sem isso um GIF seria convertido em WebP parado. */
function resolveMimeType(asset: ImagePicker.ImagePickerAsset): string {
  const declared = asset.mimeType?.trim().toLowerCase()
  if (declared === GIF || readIsGif(asset.uri)) return GIF
  const generic = !declared || declared === 'application/octet-stream'
  if (generic && hasGifExtension(asset)) return GIF
  return declared || 'image/jpeg'
}

/** Sem a edição do sistema: ela devolve imagem parada, e um GIF perderia a animação. O recorte é o do app. */
async function choose(kind: ProfileMediaKind): Promise<Picked> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 1 })
  const asset = result.canceled ? undefined : result.assets[0]
  if (!asset) return null
  const mimeType = resolveMimeType(asset)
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
