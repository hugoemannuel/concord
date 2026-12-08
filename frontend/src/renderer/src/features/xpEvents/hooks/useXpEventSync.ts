import { useEffect } from 'react'
import { useConnectionStore } from '../../../shared/store/connectionStore'
import { useXpEventStore } from '../store/xpEventStore'

/** Busca o evento de XP ativo sempre que o tempo real (re)conecta. */
export function useXpEventSync(): void {
  const phase = useConnectionStore((s) => s.ws.phase)
  useEffect(() => {
    if (phase === 'open') void useXpEventStore.getState().load()
  }, [phase])
}
