import * as ImagePicker from 'expo-image-picker'
import type { UploadFile } from '../../../shared/api/upload'
import { squareImage } from '../../serverprofile/lib/artImage'

// A imagem escolhida para o ícone do cargo: recortada em quadrado e reduzida (o servidor aceita até 256 KB).

const ACCEPT = ['image/png', 'image/jpeg', 'image/webp']
/** O lado do ícone, o mesmo do desktop (profile/lib/imageCrop.ts, ROLE_ICON_OUTPUT). */
const SIDE = 64
/** GIF não: o ícone não anima. */
const WRONG_TYPE = 'Use uma imagem PNG, JPEG ou WebP.'

/** Abre a galeria com recorte: o arquivo pronto, o motivo de não servir, ou null se a pessoa desistiu. */
export async function pickRoleIcon(): Promise<{ file: UploadFile } | { error: string } | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 })
  const asset = result.canceled ? undefined : result.assets[0]
  if (!asset) return null
  if (!ACCEPT.includes(asset.mimeType ?? 'image/jpeg')) return { error: WRONG_TYPE }
  try {
    return { file: await squareImage(asset.uri, SIDE) }
  } catch {
    return { error: WRONG_TYPE }
  }
}
