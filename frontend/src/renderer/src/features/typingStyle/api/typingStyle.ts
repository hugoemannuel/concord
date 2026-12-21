import { request } from '../../../shared/api/client'

export interface TypingPhrase {
  id: string
  text: string
}

export interface TypingStyleInput {
  animation: string
  /** Uma frase pronta; '' = a padrão ("está digitando"). */
  phrase_id: string
  /** A frase escrita pela pessoa; vale no lugar da pronta. */
  text: string
}

/** O estilo salvo na conta e o catálogo de frases (backend: internal/typingstyle). */
export interface TypingStyleSettings extends TypingStyleInput {
  animations: string[]
  phrases: TypingPhrase[]
  max_text: number
}

export function fetchTypingStyle(): Promise<TypingStyleSettings> {
  return request<TypingStyleSettings>('/users/me/typing-style')
}

export function saveTypingStyle(input: TypingStyleInput): Promise<TypingStyleSettings> {
  return request<TypingStyleSettings>('/users/me/typing-style', { method: 'PUT', body: JSON.stringify(input) })
}
