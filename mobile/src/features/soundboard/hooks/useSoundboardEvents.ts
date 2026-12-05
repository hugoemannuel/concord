import { useEffect } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { handleSoundboardEvent, startSoundboardSync, stopSoundboard } from '../lib/soundboardEvents'
import { useSoundboardStore } from '../store/soundboardStore'

/** Mesa de sons: ouve os sons tocados na minha chamada e para tudo quando ela acaba. Fica no layout raiz. */
export function useSoundboardEvents(): void {
  const signedIn = useAuthStore((s) => s.status === 'signedIn')

  useEffect(() => {
    if (!signedIn) return
    void useSoundboardStore.getState().hydrate()
    const offEvents = onWsEvent(handleSoundboardEvent)
    const offSync = startSoundboardSync()
    return () => {
      offEvents()
      offSync()
    }
  }, [signedIn])

  useEffect(
    () =>
      useCallSessionStore.subscribe((s, prev) => {
        if (s.phase === 'idle' && prev.phase !== 'idle') stopSoundboard()
      }),
    []
  )
}
