import { useEffect, useState } from 'react'
import { useConnectionStore } from '../../../shared/store/connectionStore'
import { useInBackground } from '../../../shared/store/windowActivityStore'
import { useTyping } from '../../announcements/hooks/useTyping'
import { useIncomingCallStore } from '../../call/store/incomingCallStore'
import { gateView } from '../../updates/lib/releaseGate'
import { useReleaseGateStore } from '../../updates/store/releaseGateStore'
import { nextFesta } from '../lib/agenda'
import { openWhenDue } from '../store/festaAbertura'
import { useFestasStore } from '../store/festasStore'

/** Acabou de entrar: deixa o app aparecer antes de a festa cobrir tudo. */
const SETTLE_MS = 1500
/** App aberto por dias: a festa que ainda não estava na lista precisa chegar. */
const RELOAD_MS = 3 * 60 * 60 * 1000

/** Lê as festas ao entrar, quando a conexão volta e de tempos em tempos. */
export function useFestasSync(account: boolean): void {
  useEffect(() => {
    const store = useFestasStore.getState()
    if (!account) return store.reset()
    void store.load()
    const timer = setInterval(() => void store.load(), RELOAD_MS)
    const off = useConnectionStore.subscribe((s, prev) => {
      if (s.ws.phase === 'open' && prev.ws.phase !== 'open') void store.load()
    })
    return () => {
      clearInterval(timer)
      off()
    }
  }, [account])
}

/** O app não pode ser usado até atualizar: a festa espera a versão nova. */
function useMustUpdate(): boolean {
  return useReleaseGateStore((s) => gateView(s, null).kind === 'required')
}

/**
 * Abre a festa na hora dela, uma vez por conta: quem decide se é a primeira
 * vez é o servidor, então dois aparelhos ao mesmo tempo não mostram os dois.
 */
export function useFestaSchedule(account: boolean): void {
  const { festas, offset, playing } = useFestasStore()
  const background = useInBackground()
  const typing = useTyping()
  const ringing = useIncomingCallStore((s) => s.call !== null)
  const mustUpdate = useMustUpdate()
  // Muda a cada conferência: é o que faz olhar o relógio de novo.
  const [look, setLook] = useState(0)
  const [settled, setSettled] = useState(false)

  useEffect(() => {
    if (!account) return
    const timer = setTimeout(() => setSettled(true), SETTLE_MS)
    return () => {
      clearTimeout(timer)
      setSettled(false)
    }
  }, [account])

  const looking = account && settled && !playing
  useEffect(() => {
    if (!looking) return
    return openWhenDue(
      nextFesta(festas, Date.now() + offset),
      { background, ringing, mustUpdate, typing },
      () => setLook((n) => n + 1)
    )
  }, [looking, festas, offset, background, ringing, mustUpdate, typing, look])
}
