import { useCallback, useEffect, useRef } from 'react'
import { BackHandler } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'

/** O aviso de quem tenta sair com mudanças por salvar. */
export const UNSAVED_TEXT = 'Salve ou redefina as mudanças antes de sair.'

/**
 * Voltar dentro de um editor (a seta e o botão do Android): vai para `onBack`; com
 * mudanças por salvar, avisa e fica, como o desktop. `active` false: o botão do
 * Android segue o caminho normal dele.
 */
export function useBackGuard(dirty: boolean, onBack: () => void, active = true): () => void {
  const latest = useRef({ dirty, onBack })
  useEffect(() => {
    latest.current = { dirty, onBack }
  })
  const back = useCallback((): void => {
    if (latest.current.dirty) showToast(UNSAVED_TEXT, 'error')
    else latest.current.onBack()
  }, [])
  // Uma inscrição só: a tela aberta por cima se inscreve depois e atende primeiro.
  useEffect(() => {
    if (!active) return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      back()
      return true
    })
    return () => sub.remove()
  }, [active, back])
  return back
}
