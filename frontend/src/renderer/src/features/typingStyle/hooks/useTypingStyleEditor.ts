import { useEffect, useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { ApiError } from '../../../shared/api/client'
import { fetchTypingStyle, saveTypingStyle, type TypingStyleSettings } from '../api/typingStyle'
import { draftFrom, draftPayload, sameDraft, type TypingStyleDraft } from '../lib/typingStyleDraft'

/** O motivo que o servidor deu (400) ou, em qualquer outra falha, o pedido de tentar de novo. */
function refusal(err: unknown): string {
  return err instanceof ApiError && err.status === 400 ? err.message : 'tente de novo daqui a pouco'
}

export interface TypingStyleEditor {
  saved: TypingStyleSettings
  draft: TypingStyleDraft
  dirty: boolean
  saving: boolean
  error: string | null
  change: (patch: Partial<TypingStyleDraft>) => void
  save: () => Promise<void>
}

/** O "digitando" da conta e o rascunho da tela; null enquanto não carregou (ou o servidor não tem). */
export function useTypingStyleEditor(): TypingStyleEditor | null {
  const [saved, setSaved] = useState<TypingStyleSettings | null>(null)
  const [draft, setDraft] = useState<TypingStyleDraft | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const adopt = (settings: TypingStyleSettings): void => {
    setSaved(settings)
    setDraft(draftFrom(settings))
  }

  useEffect(() => {
    let alive = true
    fetchTypingStyle()
      .then((settings) => alive && adopt(settings))
      .catch((err) => console.error('[typingStyle] load error:', err))
    return () => {
      alive = false
    }
  }, [])

  if (!saved || !draft) return null

  const save = async (): Promise<void> => {
    setSaving(true)
    setError(null)
    try {
      adopt(await saveTypingStyle(draftPayload(draft)))
      showToast.success('Pronto! É assim que os outros vão ver.')
    } catch (err) {
      setError(refusal(err))
    } finally {
      setSaving(false)
    }
  }

  return {
    saved,
    draft,
    dirty: !sameDraft(draftFrom(saved), draft),
    saving,
    error,
    change: (patch) => {
      setError(null)
      setDraft({ ...draft, ...patch })
    },
    save
  }
}
