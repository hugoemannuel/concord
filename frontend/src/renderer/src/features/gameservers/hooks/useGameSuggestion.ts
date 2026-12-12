import { useState } from 'react'
import { sendGameSuggestion } from '../api/gameSuggestions'
import { canSendGame, normalizeGame, sendResult, type SuggestionState } from '../lib/gameSuggestion'

export interface GameSuggestion extends SuggestionState {
  change(text: string): void
  submit(): Promise<void>
}

const INITIAL: SuggestionState = { text: '', status: 'idle', error: null }

/** A caixa de sugestão de jogo: o texto, o envio e o resultado (agradecimento ou erro). */
export function useGameSuggestion(): GameSuggestion {
  const [state, setState] = useState<SuggestionState>(INITIAL)

  // Escrever outra apaga o agradecimento e o erro da anterior.
  const change = (text: string): void =>
    setState((s) => ({ text, status: s.status === 'sent' ? 'idle' : s.status, error: null }))

  const submit = async (): Promise<void> => {
    if (!canSendGame(state.text, state.status)) return
    setState((s) => ({ ...s, status: 'sending', error: null }))
    const result = await sendResult(normalizeGame(state.text), sendGameSuggestion)
    setState((s) => ({ ...s, ...result }))
  }

  return { ...state, change, submit }
}
