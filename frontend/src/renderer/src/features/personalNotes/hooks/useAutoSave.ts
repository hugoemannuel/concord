import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { saveDraft, saveErrorText } from '../lib/saveDraft'

export interface AutoSaveField {
  value: string
  onChange: (e: { target: { value: string } }) => void
  onBlur: () => void
}

/**
 * Campo que se salva sozinho ao sair dele. Fechar o cartão com o texto pela
 * metade (Esc, clique fora) também salva: o campo some sem o evento de blur.
 */
export function useAutoSave(
  saved: string,
  save: (value: string) => Promise<void>,
  failedText: string
): AutoSaveField {
  /** O que foi digitado e ainda não foi salvo (null = mostra o salvo). */
  const [draft, setDraft] = useState<string | null>(null)
  /** Sair do campo e fechar o cartão logo depois não salva duas vezes. */
  const sending = useRef<string | null>(null)

  const commit = async (): Promise<void> => {
    if (draft !== null && sending.current === draft) return
    sending.current = draft
    const result = await saveDraft(draft, saved, save, (err) =>
      showToast.error(saveErrorText(err, failedText))
    )
    sending.current = null
    // Falhou: o texto continua no campo. Digitou mais no meio: vale o novo.
    if (result !== 'failed') setDraft((current) => (current === draft ? null : current))
  }

  const saveOnClose = useEffectEvent(() => void commit())
  useEffect(() => () => saveOnClose(), [])

  return {
    value: draft ?? saved,
    onChange: (e) => setDraft(e.target.value),
    onBlur: () => void commit()
  }
}
