import { useEffect } from 'react'
import { AppState } from 'react-native'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { acceptOffer, checkForUpdate, installWhenFree } from '../lib/updateFlow'

/** Confere a versão ao abrir o app e ao voltar para ele; abre o instalador quando a chamada acaba. */
export function useAppUpdate(): { accept: () => void } {
  useEffect(() => {
    void checkForUpdate(true)
    const app = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return
      installWhenFree()
      void checkForUpdate(false)
    })
    const call = useCallSessionStore.subscribe((s, prev) => {
      if (s.phase === 'idle' && prev.phase !== 'idle') installWhenFree()
    })
    return () => {
      app.remove()
      call()
    }
  }, [])
  return { accept: acceptOffer }
}
