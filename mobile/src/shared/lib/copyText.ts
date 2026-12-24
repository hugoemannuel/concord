import * as Clipboard from 'expo-clipboard'
import { showToast } from '../store/toastStore'

/** Copia e avisa (o copyText do desktop). */
export async function copyText(text: string, done = 'Link copiado!'): Promise<void> {
  try {
    await Clipboard.setStringAsync(text)
    showToast(done)
  } catch {
    showToast('Não foi possível copiar.', 'error')
  }
}
