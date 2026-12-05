import { useEffect } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { useAppUpdate } from '../hooks/useAppUpdate'
import { useAppUpdateStore } from '../store/appUpdateStore'
import { AppUpdateBanner } from './AppUpdateBanner'
import { AppUpdatePrompt } from './AppUpdatePrompt'

/** Atualização do APK (ADR 0084): confere a versão, mostra o download e o aviso com o app aberto. */
export function AppUpdateHost() {
  const { accept } = useAppUpdate()
  const status = useAppUpdateStore((s) => s.status)
  const offer = useAppUpdateStore((s) => s.offer)
  const dismiss = useAppUpdateStore((s) => s.dismiss)
  const setStatus = useAppUpdateStore((s) => s.setStatus)
  useEffect(() => {
    if (status !== 'failed') return
    showToast('Não deu para baixar a atualização. Tentamos de novo na próxima vez.', 'error')
    setStatus('idle')
  }, [status, setStatus])
  if (status === 'downloading') return <AppUpdateBanner />
  if (offer && status === 'idle') return <AppUpdatePrompt onAccept={accept} onDismiss={dismiss} />
  return null
}
