import * as ImagePicker from 'expo-image-picker'
import { showToast } from '../store/toastStore'

export const GALLERY_FAILED = 'Não foi possível abrir essa imagem.'

/** Abre a galeria só com imagens, sem recorte nem compressão. Desistir ou falhar (com o aviso) devolve lista vazia. */
export async function pickFromGallery(options: ImagePicker.ImagePickerOptions = {}): Promise<ImagePicker.ImagePickerAsset[]> {
  try {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 1, ...options })
    return result.canceled ? [] : result.assets
  } catch {
    showToast(GALLERY_FAILED, 'error')
    return []
  }
}
