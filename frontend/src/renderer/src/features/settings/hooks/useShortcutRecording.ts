import { useEffect } from 'react'
import { useKeybindStore } from '../store/keybindStore'

/**
 * Enquanto `active` (gravando um atalho em qualquer tela: mesa de áudio, overlay),
 * os atalhos do app param e o main solta os globais, para a tecla chegar à gravação.
 */
export function useShortcutRecording(active: boolean): void {
  useEffect(() => {
    if (!active) return
    const { setRecording } = useKeybindStore.getState()
    setRecording(true)
    return () => setRecording(false)
  }, [active])
}
