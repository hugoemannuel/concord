import { useEffect } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { acceptOffer } from '../lib/updateFlow'
import { useAppUpdateStore } from '../store/appUpdateStore'
import { AppUpdatePrompt } from './AppUpdatePrompt'

/**
 * Aviso "Atualizar / Agora não" e o erro do download (ADR 0084). Fica no layout raiz, junto do
 * useAppUpdate: confere logado ou não, e sair/entrar na conta não conta como abrir o app de novo.
 */
export function AppUpdateHost() {
  const status = useAppUpdateStore((s) => s.status)
  const offer = useAppUpdateStore((s) => s.offer)
  const dismiss = useAppUpdateStore((s) => s.dismiss)
  const setStatus = useAppUpdateStore((s) => s.setStatus)
  useEffect(() => {
    if (status !== 'failed') return
    showToast('Não deu para baixar a atualização. Tentamos de novo na próxima vez.', 'error')
    setStatus('idle')
  }, [status, setStatus])
  if (offer && status === 'idle') return <AppUpdatePrompt onAccept={acceptOffer} onDismiss={dismiss} />
  return null
}
