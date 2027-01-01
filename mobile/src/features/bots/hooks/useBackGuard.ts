import { useCallback, useEffect, useRef } from 'react'
import { useBackPress } from '../../../shared/hooks/useBackPress'
import { showToast } from '../../../shared/store/toastStore'

/** O aviso de quem tenta sair com mudanças por salvar. */
export const UNSAVED_TEXT = 'Salve ou redefina as mudanças antes de sair.'

/**
 * Voltar dentro de um editor (a seta, o botão do Android e o arrastar da tela): vai para `onBack`; com mudanças por
 * salvar, avisa e fica, como o desktop. `active` false: o voltar segue o caminho normal dele.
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
  useBackPress(() => {
    back()
    return true
  }, active)
  return back
}
