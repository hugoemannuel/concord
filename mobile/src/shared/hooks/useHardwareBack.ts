import { useIsFocused } from 'expo-router'
import { useEffect, useRef } from 'react'
import { BackHandler } from 'react-native'

/**
 * O Voltar do Android enquanto esta tela está na frente. `onBack` devolve true quando já resolveu (a tela fica) e
 * false para deixar o app voltar como sempre. Com uma folha aberta, quem recebe o Voltar é ela (`shared/ui/sheet`).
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
