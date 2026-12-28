import { useIsFocused } from 'expo-router'
import { useEffect, useRef } from 'react'
import { BackHandler } from 'react-native'

/**
 * O Voltar do Android enquanto esta tela está na frente. `onBack` devolve true quando já resolveu (a tela fica) e
 * false para deixar o app voltar como sempre. Dentro de uma folha (Modal) quem recebe o Voltar é o `onClose` dela.
 */
export function useHardwareBack(onBack: () => boolean): void {
  const focused = useIsFocused()
  const latest = useRef(onBack)
  useEffect(() => {
    latest.current = onBack
  })
  useEffect(() => {
    if (!focused) return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => latest.current())
    return () => sub.remove()
  }, [focused])
}
