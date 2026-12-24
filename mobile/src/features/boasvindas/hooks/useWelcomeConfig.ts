// Cópia do desktop (frontend/src/renderer/src/features/boasvindas/hooks/useWelcomeConfig.ts): mantenha os dois iguais.
import { useEffect, useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { getWelcomeConfig, saveWelcomeConfig, type WelcomeConfig } from '../api/boasVindas'
import { isDirty, toDraft, type WelcomeDraft } from '../lib/draft'
import { welcomeErrorMessage } from '../lib/errors'

export interface WelcomeConfigForm {
  /** null enquanto carrega. */
  saved: WelcomeConfig | null
  draft: WelcomeDraft | null
  failed: boolean
  saving: boolean
  dirty: boolean
  change: (patch: Partial<WelcomeDraft>) => void
  reset: () => void
  reload: () => void
  save: (askAgain: boolean) => Promise<void>
}

/** A configuração das boas-vindas do servidor e o rascunho em cima dela. */
export function useWelcomeConfig(serverId: string): WelcomeConfigForm {
  const [saved, setSaved] = useState<WelcomeConfig | null>(null)
  const [draft, setDraft] = useState<WelcomeDraft | null>(null)
  const [failed, setFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [attempt, setAttempt] = useState(0)

  const show = (config: WelcomeConfig): void => {
    setSaved(config)
    setDraft(toDraft(config))
  }

  useEffect(() => {
    let cancelled = false
    getWelcomeConfig(serverId).then(
      (config) => !cancelled && show(config),
      () => !cancelled && setFailed(true)
    )
    return () => {
      cancelled = true
    }
  }, [serverId, attempt])

  return {
    saved,
    draft,
    failed,
    saving,
    dirty: !!saved && !!draft && isDirty(toDraft(saved), draft),
    change: (patch) => setDraft((d) => d && { ...d, ...patch }),
    reset: () => saved && setDraft(toDraft(saved)),
    reload: () => {
      setFailed(false)
      setAttempt((n) => n + 1)
    },
    save: async (askAgain) => {
      if (!draft) return
      setSaving(true)
      try {
        show(await saveWelcomeConfig(serverId, { ...draft, ask_again: askAgain }))
        showToast('Boas-vindas salvas.')
      } catch (err) {
        showToast(welcomeErrorMessage(err, 'Não foi possível salvar as boas-vindas.'), 'error')
      } finally {
        setSaving(false)
      }
    }
  }
}
