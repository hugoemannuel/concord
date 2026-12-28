import * as DocumentPicker from 'expo-document-picker'
import { File } from 'expo-file-system'
import * as ImagePicker from 'expo-image-picker'
import { showToast } from '../../../shared/store/toastStore'
import type { PickedFile } from './attachments'

type Asset = ImagePicker.ImagePickerAsset

/** Nem todo seletor diz o tamanho: sem ele, o arquivo parecia vazio e era recusado. */
function sizeOf(uri: string, informed: number | null | undefined): number {
  if (informed) return informed
  try {
    return new File(uri).size ?? 0
  } catch {
    return 0
  }
}

const toPicked = (a: Asset): PickedFile => ({
  uri: a.uri,
  name: a.fileName ?? a.uri.split('/').pop() ?? 'arquivo',
  mimeType: a.mimeType ?? '',
  size: sizeOf(a.uri, a.fileSize),
  ...(a.width ? { width: a.width } : {}),
  ...(a.height ? { height: a.height } : {}),
  ...(a.duration ? { duration_ms: Math.round(a.duration) } : {})
})

/** Fotos e vídeos da galeria (vários de uma vez). Cancelar devolve lista vazia. */
export async function pickFromGallery(): Promise<PickedFile[]> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images', 'videos'], allowsMultipleSelection: true, quality: 1 })
  return result.canceled ? [] : result.assets.map(toPicked)
}

/** Tira uma foto ou grava um vídeo na câmera; sem permissão ou cancelando, devolve lista vazia. */
export async function pickFromCamera(): Promise<PickedFile[]> {
  const permission = await ImagePicker.requestCameraPermissionsAsync()
  if (!permission.granted) {
    showToast('Sem permissão da câmera. Libere nas configurações do Android.', 'error')
    return []
  }
  const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images', 'videos'], quality: 1 })
  return result.canceled ? [] : result.assets.map(toPicked)
}

/** Arquivos do aparelho, de qualquer tipo e vários de uma vez. */
export async function pickDocuments(): Promise<PickedFile[]> {
  const result = await DocumentPicker.getDocumentAsync({ type: '*/*', multiple: true, copyToCacheDirectory: true })
  if (result.canceled) return []
  return result.assets.map((a) => ({ uri: a.uri, name: a.name, mimeType: a.mimeType ?? '', size: sizeOf(a.uri, a.size) }))
}
