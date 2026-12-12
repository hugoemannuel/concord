import { useState } from 'react'
import { sendGameSuggestion } from '../api/gameSuggestions'
import { normalizeSuggestion, suggestionErrorText } from '../lib/gameSuggestion'

export type SuggestionStatus = 'idle' | 'sending' | 'sent' | 'error'

export interface GameSuggestionState {
  text: string
  setText(text: string): void
  status: SuggestionStatus
  /** Mensagem do último erro de envio. */
  error: string | null
  /** Tem algo para enviar e não está enviando. */
  canSend: boolean
  submit(): Promise<void>
}

/** Campo e envio da sugestão de jogo: enviar nunca fecha nada, só agradece ou mostra o erro. */
export function useGameSuggestion(): GameSuggestionState {
  const [text, setRawText] = useState('')
  const [status, setStatus] = useState<SuggestionStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  // Escrever outra apaga o agradecimento e o erro da anterior.
  const setText = (next: string): void => {
    setRawText(next)
    setError(null)
    setStatus((s) => (s === 'sending' ? s : 'idle'))
  }
  const game = normalizeSuggestion(text)
  const canSend = game !== null && status !== 'sending'

  const submit = async (): Promise<void> => {
    if (game === null || status === 'sending') return
    setStatus('sending')
    try {
      await sendGameSuggestion(game)
      setRawText('')
      setStatus('sent')
    } catch (err) {
      setError(suggestionErrorText(err))
      setStatus('error')
    }
  }

  return { text, setText, status, error, canSend, submit }
}
