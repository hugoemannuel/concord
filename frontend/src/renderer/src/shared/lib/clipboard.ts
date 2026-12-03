import { showToast } from '../store/toastStore'

/**
 * Copia o texto e avisa com um toast (o mesmo "Copiar texto" do chat e dos
 * comentários). Resolve com true se copiou (para quem quer marcar o botão).
 */
export function copyText(text: string): Promise<boolean> {
  if (!navigator.clipboard) {
    showToast.error('Não deu para copiar.')
    return Promise.resolve(false)
  }
  return navigator.clipboard.writeText(text).then(
    () => {
      showToast.success('Copiado')
      return true
    },
    () => {
      showToast.error('Não deu para copiar.')
      return false
    }
  )
}
