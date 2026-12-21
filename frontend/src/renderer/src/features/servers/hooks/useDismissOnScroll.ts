import { useEffect } from 'react'

/** Fecha uma dica solta na tela quando algo rola, a janela muda de tamanho ou no Esc. */
export function useDismissOnScroll(onClose: () => void): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('scroll', onClose, true)
    window.addEventListener('resize', onClose)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('scroll', onClose, true)
      window.removeEventListener('resize', onClose)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [onClose])
}
