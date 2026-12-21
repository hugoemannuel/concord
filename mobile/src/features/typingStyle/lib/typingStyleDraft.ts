// Cópia do desktop (frontend/src/renderer/src/features/typingStyle/lib): mantenha os dois iguais.
import type { TypingPhrase, TypingStyleInput, TypingStyleSettings } from '../api/typingStyle'

/** choice da frase escrita pela pessoa ('' = a padrão; o resto é id de frase pronta). */
export const CUSTOM_PHRASE = 'propria'

/** O que está na tela, antes de salvar. */
export interface TypingStyleDraft {
  animation: string
  choice: string
  text: string
}

export function draftFrom(saved: TypingStyleSettings): TypingStyleDraft {
  const { animation, phrase_id: id, text, phrases } = saved
  if (text) return { animation, choice: CUSTOM_PHRASE, text }
  return { animation, choice: phrases.some((p) => p.id === id) ? id : '', text: '' }
}

/** O texto só vai se for a escolha; o servidor confere e arruma. */
export function draftPayload(draft: TypingStyleDraft): TypingStyleInput {
  const custom = draft.choice === CUSTOM_PHRASE
  return {
    animation: draft.animation,
    phrase_id: custom ? '' : draft.choice,
    text: custom ? draft.text.trim() : ''
  }
}

/** A frase da prévia ('' = "está digitando"). */
export function draftPhrase(draft: TypingStyleDraft, phrases: TypingPhrase[]): string {
  const { phrase_id: id, text } = draftPayload(draft)
  return text || (phrases.find((p) => p.id === id)?.text ?? '')
}

/** Corta no limite contando caracteres, como o servidor (o maxLength do campo conta o emoji como dois). */
export function limitText(text: string, max: number): string {
  return [...text].slice(0, max).join('')
}

export function sameDraft(a: TypingStyleDraft, b: TypingStyleDraft): boolean {
  const [x, y] = [draftPayload(a), draftPayload(b)]
  return x.animation === y.animation && x.phrase_id === y.phrase_id && x.text === y.text
}
