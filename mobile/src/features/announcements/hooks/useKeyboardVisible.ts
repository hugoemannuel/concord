import { useEffect, useState } from 'react'
import { Keyboard } from 'react-native'

/** Teclado aberto: a pessoa está escrevendo, o aviso espera para não abrir sob o dedo dela. */
export function useKeyboardVisible(): boolean {
  const [visible, setVisible] = useState(() => Keyboard.isVisible?.() ?? false)
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setVisible(true))
    const hide = Keyboard.addListener('keyboardDidHide', () => setVisible(false))
    return () => {
      show.remove()
      hide.remove()
    }
  }, [])
  return visible
}
