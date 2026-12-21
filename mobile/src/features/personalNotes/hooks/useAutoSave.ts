import { useEffect, useEffectEvent, useState } from 'react'
import { AppState } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { draftSession, submitDraft, unsavedDraft } from '../lib/draftQueue'
import { saveErrorText } from '../lib/saveDraft'

export interface AutoSaveField {
  value: string
  onChangeText: (text: string) => void
  onBlur: () => void
}

/**
 * Campo que se salva sozinho ao sair dele; voltar de tela ou minimizar o app com o texto pela metade também salva. O
 * que falhou ao salvar volta quando o campo reabre (`key` diz qual é o campo).
 */
export function useAutoSave(key: string, saved: string, save: (value: string) => Promise<void>, failedText: string): AutoSaveField {
  /** O que foi digitado e ainda não foi salvo (null = mostra o salvo). */
  const [draft, setDraft] = useState<string | null>(() => unsavedDraft(key))
  const [session] = useState(draftSession)

  const commit = async (): Promise<void> => {
    if (draft === null) return
    const onError = (err: unknown): void => showToast(saveErrorText(err, failedText), 'error')
    const result = await submitDraft({ key, session, draft, saved, save, onError })
    // Falhou: o texto continua no campo. Digitou mais no meio: vale o novo.
    if (result === 'saved' || result === 'unchanged') setDraft((current) => (current === draft ? null : current))
  }

  const flush = useEffectEvent(() => void commit())
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') flush()
    })
    return () => {
      sub.remove()
      flush()
    }
  }, [])

  return { value: draft ?? saved, onChangeText: setDraft, onBlur: () => void commit() }
}
