import * as ImagePicker from 'expo-image-picker'
import type { PickedFile } from '../../chat/lib/attachments'

const toPicked = (a: ImagePicker.ImagePickerAsset): PickedFile => ({
  uri: a.uri,
  name: a.fileName ?? a.uri.split('/').pop() ?? 'imagem',
  mimeType: a.mimeType ?? '',
  size: a.fileSize ?? 0
})

/** Imagens da galeria (só fotos: a proposta não aceita vídeo). Cancelar devolve lista vazia. */
export async function pickImages(limit: number): Promise<PickedFile[]> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: limit, quality: 1 })
  return result.canceled ? [] : result.assets.map(toPicked)
}
