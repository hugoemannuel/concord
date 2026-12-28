import { useCallback, useEffect, useRef, useState } from 'react'
import { Keyboard, type ViewInstance } from 'react-native'

/**
 * Quanto do pé de uma View está atrás do teclado, em dp. Mede a posição real na janela: faixa no topo, área segura e
 * tela dividida já entram na conta. O Android de ponta a ponta não encolhe a janela, então quem tem campo afasta o
 * conteúdo com isto. Use só um `paddingBottom` na View medida: o tamanho dela não pode depender do resultado.
 */
export function useKeyboardOverlap(enabled = true) {
  const ref = useRef<ViewInstance>(null)
  const [overlap, setOverlap] = useState(0)

  const measure = useCallback(() => {
    if (!Keyboard.metrics()) return setOverlap(0)
    ref.current?.measureInWindow((_x, y, _width, height) => {
      // Lido de novo: o teclado pode ter fechado enquanto a medida chegava.
      const top = Keyboard.metrics()?.screenY
      setOverlap(top === undefined ? 0 : Math.max(0, y + height - top))
    })
  }, [])

  useEffect(() => {
    if (!enabled) return
    measure()
    const subs = [Keyboard.addListener('keyboardDidShow', measure), Keyboard.addListener('keyboardDidHide', measure)]
    return () => subs.forEach((sub) => sub.remove())
  }, [enabled, measure])

  // Uma faixa que aparece ou some com o teclado aberto muda a altura da View: mede de novo.
  return { ref, overlap: enabled ? overlap : 0, onLayout: enabled ? measure : undefined }
}
