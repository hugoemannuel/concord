// Cópia adaptada do desktop (frontend/src/renderer/src/features/bots/lib/botDraft.ts): no celular a foto salva na hora,
// então o rascunho é só de texto.
import { NAME_CHARS_MESSAGE, nameCharsError } from '../../auth/lib/nameChars'
import { charCount, MAX_BIO, MAX_DISPLAY_NAME } from '../../profile/lib/profileValidation'
import type { Bot, BotPatch } from '../api/bots'

// Os limites são os do servidor (internal/botapp).
export const MAX_BOT_DESCRIPTION = 400

export type BotText = Pick<Bot, 'name' | 'description' | 'bio'>
type Errors = Partial<Record<keyof BotText, string>>

export const textOfBot = ({ name, description, bio }: Bot): BotText => ({ name, description, bio })

/** O problema do nome, ou null. */
export function botNameError(raw: string): string | null {
  const name = raw.trim()
  if (!name) return 'Dê um nome ao bot.'
  if (charCount(name) > MAX_DISPLAY_NAME) return `Até ${MAX_DISPLAY_NAME} letras.`
  return nameCharsError(name) ? NAME_CHARS_MESSAGE : null
}

const tooLong = (text: string, max: number): string | null => (charCount(text.trim()) > max ? `Até ${max} letras.` : null)

export function botTextErrors(draft: BotText): Errors {
  const found: [keyof BotText, string | null][] = [
    ['name', botNameError(draft.name)],
    ['description', tooLong(draft.description, MAX_BOT_DESCRIPTION)],
    ['bio', tooLong(draft.bio, MAX_BIO)]
  ]
  return Object.fromEntries(found.filter(([, error]) => error !== null))
}

/** Só o que mudou; vazio = nada a salvar. */
export function botTextPatch(bot: Bot, draft: BotText): BotPatch {
  const keys: (keyof BotText)[] = ['name', 'description', 'bio']
  return Object.fromEntries(keys.filter((k) => draft[k].trim() !== bot[k]).map((k) => [k, draft[k].trim()]))
}
