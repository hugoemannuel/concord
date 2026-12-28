import { useEffect } from 'react'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { followCall, startPalpites } from '../store/palpitesLive'
import { usePalpitesStore } from '../store/palpitesStore'
import { PalpitePanel } from './PalpitePanel'

/**
 * Com a sessão aberta: aprende se a pessoa vê os palpites (a prévia do time), acompanha os da chamada em que ela
 * está e mostra o painel quando aberto. Fora da prévia, nada aparece.
 */
export function PalpitesGate() {
  const enabled = usePalpitesStore((s) => s.enabled)
  const callId = useCallSessionStore((s) => s.callId)
  useEffect(() => startPalpites(), [])
  useEffect(() => followCall(callId, enabled), [callId, enabled])
  return <PalpitePanel />
}
