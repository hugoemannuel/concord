import * as ImagePicker from 'expo-image-picker'
import type { ProofImage } from './conductForm'

/** Abre a galeria para escolher as provas (várias de uma vez); desistir devolve lista vazia. */
export async function pickProofs(): Promise<ProofImage[]> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, quality: 1 })
  if (result.canceled) return []
  return result.assets.map((a) => ({ uri: a.uri, name: a.fileName ?? 'prova.jpg', mimeType: a.mimeType ?? 'image/jpeg', size: a.fileSize ?? 0 }))
}
