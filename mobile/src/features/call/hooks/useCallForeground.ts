import { useEffect } from 'react'
import { createCallForeground, type ForegroundPort } from '../lib/callForeground'
import { notifeeForeground } from '../lib/notifeeForeground'
import { useCallEntryStore } from '../store/callEntryStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { useCameraStore } from '../store/cameraStore'

/** Mantém o serviço em primeiro plano ligado enquanto há chamada: ir para outra tela não derruba mais. */
export function useCallForeground(port: ForegroundPort = notifeeForeground): void {
  useEffect(() => {
    const fg = createCallForeground(port)
    const sync = (): void => {
      const { phase, name, micDenied } = useCallSessionStore.getState()
      // Trocando de chamada (movido de canal): desligar aqui e religar em segundo plano o Android não deixa.
      if (phase === 'idle' && useCallEntryStore.getState().entering) return
      fg.sync({ phase, name, micDenied, cameraOn: useCameraStore.getState().on })
    }
    sync()
    const stops = [useCallSessionStore.subscribe(sync), useCallEntryStore.subscribe(sync), useCameraStore.subscribe(sync)]
    return () => stops.forEach((stop) => stop())
  }, [port])
}
