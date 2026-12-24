import { useCallback, useEffect, useState } from 'react'
import { onRealtimeOpen } from '../../../shared/api/realtime'
import { useKeyboardVisible } from '../../announcements/hooks/useKeyboardVisible'
import { canShowAnnouncement } from '../../announcements/lib/canShowAnnouncement'
import { useAppUpdateStore } from '../../appUpdate/store/appUpdateStore'
import { useAuthStore } from '../../auth/store/authStore'
import { useIncomingCallStore } from '../../call/store/incomingCallStore'
import { useAppActive } from '../../profile/hooks/pauseSignals'
import { isWatching, useRetrospectivaStore } from '../../retrospectiva/store/retrospectivaStore'
import { nextFesta } from '../lib/agenda'
import { openWhenDue } from '../store/festaAbertura'
import { useFestasStore } from '../store/festasStore'
import { FestaCena } from './FestaCena'

/** Lê as festas ao abrir e a cada conexão. */
function useFestasSync(): void {
  useEffect(() => {
    void useFestasStore.getState().load()
    const off = onRealtimeOpen(() => void useFestasStore.getState().load())
    return () => {
      off()
      useFestasStore.getState().reset()
    }
  }, [])
}

/** Brasília (UTC-3): o ano em que a festa começa. */
const yearOf = (startsAt: number): string => String(new Date(startsAt - 3 * 3_600_000).getUTCFullYear())

/**
 * O dia de Natal e a virada do ano, uma vez por conta (ADR 0123). Montado no layout logado: abre na
 * hora dela, com o app em primeiro plano, sem chamada tocando, atualização na tela nem teclado aberto.
 */
export function FestasHost() {
  useFestasSync()
  const { festas, offset, playing } = useFestasStore()
  const background = !useAppActive()
  // No meio de uma mensagem ou da Retrospectiva: espera (a contagem da virada tem hora e não espera).
  const keyboard = useKeyboardVisible()
  const watching = useRetrospectivaStore(isWatching)
  const typing = keyboard || watching
  const ringing = useIncomingCallStore((s) => s.call !== null)
  const mustUpdate = !useAppUpdateStore((s) => canShowAnnouncement(s.status, s.offer !== null))
  const name = useAuthStore((s) => s.user?.display_name || s.user?.username || '')
  const [look, setLook] = useState(0)
  const close = useCallback(() => useFestasStore.getState().stop(), [])

  useEffect(() => {
    if (playing) return
    return openWhenDue(nextFesta(festas, Date.now() + offset), { background, ringing, mustUpdate, typing }, () => setLook((n) => n + 1))
  }, [playing, festas, offset, background, ringing, mustUpdate, typing, look])

  // Tocou uma chamada: atender vem antes da festa.
  useEffect(() => {
    if (ringing) close()
  }, [ringing, close])

  if (!playing) return null
  const { festa, countdown } = playing
  return <FestaCena key={festa.id} kind={festa.kind} countdown={countdown} year={yearOf(festa.startsAt)} name={name} onClose={close} />
}
