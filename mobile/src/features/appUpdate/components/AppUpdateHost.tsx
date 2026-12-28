import { useEffect } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { acceptOffer, startRequiredUpdate } from '../lib/updateFlow'
import { useAppUpdateStore } from '../store/appUpdateStore'
import { AppUpdatePrompt } from './AppUpdatePrompt'
import { RequiredUpdateSheet } from './RequiredUpdateSheet'

/**
 * Aviso "Atualizar / Agora não" e o erro do download (ADR 0084), ou o bloqueio da versão obrigatória (ADR 0158),
 * que espera a chamada acabar. Fica no layout raiz, junto do
 * useAppUpdate: confere logado ou não, e sair/entrar na conta não conta como abrir o app de novo.
 */
export function AppUpdateHost() {
  const status = useAppUpdateStore((s) => s.status)
  const offer = useAppUpdateStore((s) => s.offer)
  const required = useAppUpdateStore((s) => s.required !== null)
  const inCall = useCallSessionStore((s) => s.phase !== 'idle')
  const dismiss = useAppUpdateStore((s) => s.dismiss)
  const setStatus = useAppUpdateStore((s) => s.setStatus)
  useEffect(() => {
    if (status !== 'failed' || required) return
    showToast('Não deu para baixar a atualização. Tentamos de novo na próxima vez.', 'error')
    setStatus('idle')
  }, [status, required, setStatus])
  if (required) return inCall ? null : <RequiredUpdateSheet status={status} onUpdate={startRequiredUpdate} />
  if (offer && status === 'idle') return <AppUpdatePrompt onAccept={acceptOffer} onDismiss={dismiss} />
  return null
}
