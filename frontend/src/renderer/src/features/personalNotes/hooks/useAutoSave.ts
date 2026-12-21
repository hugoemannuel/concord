import { useEffect, useEffectEvent, useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { draftSession, submitDraft, unsavedDraft } from '../lib/draftQueue'
import { saveErrorText } from '../lib/saveDraft'

export interface AutoSaveField {
  value: string
  onChange: (e: { target: { value: string } }) => void
  onBlur: () => void
}

/**
 * Campo que se salva sozinho ao sair dele. Fechar o cartão com o texto pela
 * metade (Esc, clique fora) ou esconder a janela também salva. O que falhou ao
 * salvar volta quando o campo reabre (`key` diz qual é o campo).
 */
export function useAutoSave(
  key: string,
  saved: string,
  save: (value: string) => Promise<void>,
  failedText: string
): AutoSaveField {
  /** O que foi digitado e ainda não foi salvo (null = mostra o salvo). */
  const [draft, setDraft] = useState<string | null>(() => unsavedDraft(key))
  const [session] = useState(draftSession)

  const commit = async (): Promise<void> => {
    if (draft === null) return
    const onError = (err: unknown): void => {
      showToast.error(saveErrorText(err, failedText))
    }
    const result = await submitDraft({ key, session, draft, saved, save, onError })
    // Falhou: o texto continua no campo. Digitou mais no meio: vale o novo.
    if (result === 'saved' || result === 'unchanged')
      setDraft((current) => (current === draft ? null : current))
  }

  const flush = useEffectEvent(() => void commit())
  useEffect(() => {
    const onHide = (): void => {
      if (document.visibilityState === 'hidden') flush()
    }
    document.addEventListener('visibilitychange', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      flush()
    }
  }, [])

  return {
    value: draft ?? saved,
    onChange: (e) => setDraft(e.target.value),
    onBlur: () => void commit()
  }
}
