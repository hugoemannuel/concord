import { useEffect } from 'react'
import { Vibration } from 'react-native'
import { playSound, stopSound } from '../lib/sounds/soundPlayer'
import { useCallSessionStore } from '../store/callSessionStore'
import { useIncomingCallStore } from '../store/incomingCallStore'

/** O toque repete enquanto a chamada toca (o som cabe no intervalo), como no desktop. */
const RING_INTERVAL_MS = 2000
/** O som de chamando, para quem liga: mais espaçado, como o do telefone. */
const DIAL_INTERVAL_MS = 3000
/** Espera, vibra, descansa (ms); o Android repete até cancelar. */
const RING_VIBRATION = [0, 800, 1200]

/** Toca e vibra enquanto uma chamada chega, e faz o som de chamando enquanto a que eu fiz espera resposta. */
export function useCallRinging(): void {
  const incoming = useIncomingCallStore((s) => s.call?.callId ?? null)
  const dialing = useCallSessionStore((s) => s.phase === 'outgoing')
  const interval = incoming ? RING_INTERVAL_MS : dialing ? DIAL_INTERVAL_MS : null

  useEffect(() => {
    if (!interval) return
    playSound('ring')
    const timer = setInterval(() => playSound('ring'), interval)
    return () => {
      clearInterval(timer)
      stopSound('ring')
    }
  }, [interval])

  useEffect(() => {
    if (!incoming) return
    Vibration.vibrate(RING_VIBRATION, true)
    return () => Vibration.cancel()
  }, [incoming])
}
