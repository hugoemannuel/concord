import * as ImagePicker from 'expo-image-picker'
import type { UploadFile } from '../../../shared/api/upload'
import { useCropStore } from '../../profile/store/cropStore'

// A imagem escolhida para o ícone do cargo: recortada em quadrado e reduzida (o servidor aceita até 256 KB).

const ACCEPT = ['image/png', 'image/jpeg', 'image/webp']
/** GIF não: o ícone não anima. */
const WRONG_TYPE = 'Use uma imagem PNG, JPEG ou WebP.'

/** Abre a galeria e o recorte do app: o arquivo pronto, o motivo de não servir, ou null se a pessoa desistiu. */
export async function pickRoleIcon(): Promise<{ file: UploadFile } | { error: string } | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 1 })
  const asset = result.canceled ? undefined : result.assets[0]
  if (!asset) return null
  const mimeType = asset.mimeType ?? 'image/jpeg'
  if (!ACCEPT.includes(mimeType)) return { error: WRONG_TYPE }
  const file = await useCropStore.getState().open({ kind: 'roleIcon', file: { uri: asset.uri, name: asset.fileName ?? 'icone', mimeType } })
  return file && { file }
}
